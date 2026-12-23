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
import { AiScreenshotImportDialog } from "./designer/AiScreenshotImportDialog";
import { Save, PenTool, Layout, ClipboardList, FolderOpen, Users, Target, User as UserIcon, Wand2, Check, X as CloseIcon, Loader2, Sparkles } from "lucide-react";
import { PageHeader } from "./PageHeader";
import { Popup } from "@/components/ui/Popup";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Exercise, UserProfile } from "@/types";
import { generateFrameImages } from "@/lib/canvasUtils";
import { checkTextQuality, optimizeExerciseDescription, TranslateCanvasResult } from "../services/geminiService";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface DesignerTabProps {
  editExercise?: Exercise | null;
  onSaveComplete?: () => void;
  onUnsavedChangesChange?: (hasUnsaved: boolean, saveFn?: () => Promise<void>) => void;
}

export function DesignerTab({ editExercise, onSaveComplete, onUnsavedChangesChange }: DesignerTabProps) {
  const { user, profile, isSuperuser, isAdmin } = useAuth();
  // Unsaved changes state
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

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
    setIsDirty(true);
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
    setIsDirty(true);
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
    setIsDirty(true);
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
  const [gamePhase, setGamePhase] = useState("");
  const [principles, setPrinciples] = useState<string[]>([]);
  const [methods, setMethods] = useState("");
  const [organization, setOrganization] = useState("");
  const [procedure, setProcedure] = useState("");
  const [variations, setVariations] = useState("");
  const [coaching, setCoaching] = useState("");
  const [isHidden, setIsHidden] = useState(false);

  // AI State
  const [aiLoading, setAiLoading] = useState<Record<string, boolean>>({});
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, string>>({});

  // Full Coherence Optimization States
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [showOptimizationModal, setShowOptimizationModal] = useState(false);
  const [optimizedData, setOptimizedData] = useState<{ organization?: string, procedure: string, variations: string, coaching: string } | null>(null);
  const [showAiScreenshotModal, setShowAiScreenshotModal] = useState(false);
  const [aiCanvasNotice, setAiCanvasNotice] = useState<string | null>(null);

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  const canvasRef = useRef<any>(null);

  useEffect(() => {
    const unsubscribeEx = subscribeToExercises((exercises) => {
      setExistingTypes(Array.from(new Set(exercises.map(e => e.type).filter(Boolean))));
      const fromEx = exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])).filter(Boolean) as string[];
      setExistingPrinciples(Array.from(new Set([...ALL_PRINCIPLES_FLAT, ...fromEx])));
      setExistingMethods(Array.from(new Set(exercises.map(e => e.methods).filter(Boolean))));
      setExistingTrainers(Array.from(new Set(exercises.map(e => e.trainer).filter(Boolean))) as string[]);
      setExistingGoals(Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[]);
    });
    // Nutzerliste nur für Admins (Trainername sonst aus der Übung)
    const unsubUsers = isAdmin ? subscribeToUsers(setAllUsers) : () => {};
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
      // Ältere hochgeladene Übungen haben die Spielphase versehentlich auch als Trainingsphase gespeichert
      setPhase(editExercise.phase && editExercise.phase !== editExercise.gamePhase ? editExercise.phase : "");
      setGamePhase(editExercise.gamePhase || "");
      setPrinciples(Array.isArray(editExercise.principle) ? editExercise.principle : (editExercise.principle ? [editExercise.principle] : []));
      setMethods(editExercise.methods || "");
      setOrganization(editExercise.organization || "");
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
      setIsDirty(false);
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

  // Window beforeunload listener: warn user if leaving or reloading the page while edits are unsaved
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "Du hast ungespeicherte Änderungen in deiner Grafik.";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  const handleSaveToDatabase = async (skipOnComplete = false) => {
    const finalName = name.trim() || "Übung ohne Titel";
    const finalTrainer = trainer.trim() || profile?.displayName || user?.displayName || user?.email || "Trainer";
    const finalTrainerId = trainerId || user?.uid || "";
    const finalType = type.trim();
    const finalPhase = phase.trim();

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
          name: finalName,
          trainer: finalTrainer,
          trainerId: finalTrainerId,
          goal: goals,
          type: finalType,
          players,
          phase: finalPhase,
          gamePhase,
          principle: principles,
          methods,
          organization: organization.trim(),
          procedure,
          variations,
          coaching,
          image,
          imageCropped,
          canvasState,
          frames: framesData,
          isHidden
        });
        setIsDirty(false);
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich aktualisiert.",
          type: 'success'
        });
        if (!skipOnComplete && onSaveComplete) onSaveComplete();
      } else {
        await saveExercise({
          name: finalName,
          trainer: finalTrainer,
          trainerId: finalTrainerId,
          goal: goals,
          type: finalType,
          players,
          phase: finalPhase,
          gamePhase,
          principle: principles,
          methods,
          organization: organization.trim(),
          procedure,
          variations,
          coaching,
          image,
          imageCropped,
          canvasState,
          frames: framesData,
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
        setGamePhase("");
        setPrinciples([]);
        setMethods("");
        setOrganization("");
        setProcedure("");
        setVariations("");
        setCoaching("");
        setElements([]);
        setFrames([{ id: 'frame-1', elements: [] }]);
        setCurrentFrameIndex(0);
        setHistory([]);
        setIsDirty(false);
        
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich zur Sammlung hinzugefügt.",
          type: 'success'
        });
        if (!skipOnComplete && onSaveComplete) onSaveComplete();
      }
    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Übung.",
        type: 'error'
      });
      throw error;
    }
  };

  // Inform parent container (e.g. App.tsx) about unsaved changes and provide save callback
  useEffect(() => {
    if (onUnsavedChangesChange) {
      onUnsavedChangesChange(isDirty, () => handleSaveToDatabase(true));
    }
  }, [isDirty, onUnsavedChangesChange, name, trainer, trainerId, goals, type, players, phase, gamePhase, principles, methods, organization, procedure, variations, coaching, isHidden, frames, fieldType, editExercise]);

  useEffect(() => {
    return () => {
      if (onUnsavedChangesChange) {
        onUnsavedChangesChange(false);
      }
    };
  }, [onUnsavedChangesChange]);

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
      setIsDirty(true);
      setAiSuggestions(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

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

  const handleApplyAiCanvasResult = (result: TranslateCanvasResult, mode: "replace" | "append") => {
    saveHistory();
    if (mode === "replace") {
      setFieldType(result.fieldType);
      setElements(result.elements);
    } else {
      setElements((prev) => [...prev, ...result.elements]);
    }
    setIsDirty(true);
    setAiCanvasNotice(result.summary || `${result.elements.length} Elemente per KI übernommen.`);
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
            className="h-7 px-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 gap-1.5"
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
              <span className="text-xs font-bold text-emerald-700">KI Vorschlag:</span>
              <div className="flex gap-1">
                <Button aria-label="KI-Vorschlag verwerfen" 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-rose-500 hover:text-rose-600 hover:bg-rose-100 rounded-full"
                  onClick={() => setAiSuggestions(prev => {
                    const next = { ...prev };
                    delete next[field];
                    return next;
                  })}
                >
                  <CloseIcon size={14} />
                </Button>
                <Button aria-label="KI-Vorschlag übernehmen" 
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
    <div className="space-y-6">
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />
      <PageHeader
        title={editExercise ? "Grafik bearbeiten" : "Grafik erstellen"}
        icon={<PenTool />}
        description={editExercise ? "Bearbeite die Grafik und Details deiner Übung." : "Zeichne eine Übung und speichere sie direkt in der Datenbank."}
        actions={
          <>
          {editExercise && (
            <Button 
              variant="outline" 
              onClick={() => {
                if (isDirty) {
                  setIsDiscardConfirmOpen(true);
                } else {
                  if (onSaveComplete) onSaveComplete();
                }
              }} 
              className="rounded-lg shadow-2xs transition-all"
            >
              Abbrechen
            </Button>
          )}
          <Button onClick={handleSaveToDatabase} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs transition-all">
            <Save size={16} /> {editExercise ? "Übung aktualisieren" : "Als Übung speichern"}
          </Button>
          </>
        }
      />

      <div className="flex flex-col xl:flex-row gap-8">
        {/* Left Column: Designer */}
        <div className="flex-1 flex flex-col items-center">
          {isSuperuser && (
            <div className="w-full max-w-[850px] flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAiScreenshotModal(true)}
                className="h-8 text-xs font-semibold border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 hover:text-emerald-800 rounded-xl gap-1.5 shadow-2xs cursor-pointer"
              >
                <Sparkles size={14} /> Aus Bild / Screenshot (KI)
              </Button>
              {aiCanvasNotice && (
                <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-xl px-3 py-1">
                  <span className="truncate max-w-[420px]">{aiCanvasNotice}</span>
                  <button
                    type="button"
                    onClick={() => setAiCanvasNotice(null)}
                    className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
                    aria-label="Hinweis schließen"
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>
              )}
            </div>
          )}
          <DesignerToolbar
            fieldType={fieldType} setFieldType={(val) => { setFieldType(val); setIsDirty(true); }}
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
                  <HoldToDeleteButton 
                    className="absolute top-1 right-1 bg-white/80 hover:bg-rose-100 text-rose-600 rounded-full w-5 h-5 flex items-center justify-center z-10"
                    aria-label={`Bild ${idx + 1} löschen`}
                    onHoldComplete={() => {
                      saveHistory();
                      const newFrames = frames.filter((_, i) => i !== idx);
                      setFrames(newFrames);
                      setIsDirty(true);
                      if (currentFrameIndex >= newFrames.length) {
                        setCurrentFrameIndex(newFrames.length - 1);
                      } else if (currentFrameIndex > idx) {
                        setCurrentFrameIndex(currentFrameIndex - 1);
                      }
                    }}
                  >
                    ×
                  </HoldToDeleteButton>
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
                setIsDirty(true);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-xs font-bold mt-1">Duplizieren</span>
            </button>
            
            <button 
              className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex flex-col items-center justify-center text-slate-500 hover:text-emerald-600 transition-all"
              onClick={() => {
                saveHistory();
                const newFrame = { id: `frame-${Date.now()}`, elements: [] };
                setFrames([...frames, newFrame]);
                setCurrentFrameIndex(frames.length);
                setIsDirty(true);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-xs font-bold mt-1">Neu</span>
            </button>
          </div>
        </div>

        {/* Right Column: Form */}
        <div className="w-full xl:w-[400px] shrink-0">
          <Card>
            <CardHeader className="relative">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle>Übungsdetails</CardTitle>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Alle Angaben optional
                    </span>
                  </div>
                  <CardDescription className="mt-1">
                    Keine Pflichtfelder – du kannst die Grafik direkt speichern oder Details nach Wunsch ausfüllen.
                  </CardDescription>
                </div>
                {isSuperuser && (
                  <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100">
                    <Label htmlFor="hidden-toggle" className="text-xs font-bold cursor-pointer text-amber-700">Versteckt</Label>
                    <input 
                      id="hidden-toggle"
                      type="checkbox" 
                      checked={isHidden} 
                      onChange={(e) => { setIsHidden(e.target.checked); setIsDirty(true); }}
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Name der Übung</Label>
                <Input value={name} onChange={e => { setName(e.target.value); setIsDirty(true); }} placeholder="z.B. 4v4 auf 2 Tore" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainer</Label>
                  {isSuperuser ? (
                    <Select value={trainerId} items={{
                      ...Object.fromEntries(allUsers.map(u => [u.uid, u.displayName || u.email])),
                      ...(trainerId && !allUsers.find(u => u.uid === trainerId) ? { [trainerId]: trainer || "Unbekannter Trainer" } : {}),
                    }} onValueChange={(val) => {
                      setTrainerId(val);
                      setIsDirty(true);
                      const selected = allUsers.find(u => u.uid === val);
                      if (selected) setTrainer(selected.displayName || selected.email);
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Trainer wählen" />
                      </SelectTrigger>
                      <SelectContent>
                        {allUsers.map(u => (
                          <SelectItem key={u.uid} value={u.uid}>
                            {u.displayName ? `${u.displayName} (${u.email})` : u.email}
                          </SelectItem>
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
                  <Input value={players} onChange={e => { setPlayers(e.target.value); setIsDirty(true); }} placeholder="z.B. 8-12" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsziel(e)</Label>
                  <MultiSelectCombobox options={existingGoals} selectedValues={goals} onValuesChange={(val) => { setGoals(val); setIsDirty(true); }} placeholder="Wählen..." />
                </div>
                <div className="space-y-2">
                  <Label>Trainingstyp</Label>
                  <ComboboxInput options={existingTypes} value={type} onValueChange={(val) => { setType(val); setIsDirty(true); }} placeholder="Wählen..." />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Spielphase & Unterphasen</Label>
                <GamePhaseSelect value={gamePhase} onChange={(val) => { setGamePhase(val); setIsDirty(true); }} placeholder="Spielphase & Unterphasen wählen..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsphase</Label>
                  <Select value={phase} onValueChange={(val) => { setPhase(val); setIsDirty(true); }}>
                    <SelectTrigger><SelectValue placeholder="Wählen..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Aufwärmen">Aufwärmen</SelectItem>
                      <SelectItem value="Hauptteil">Hauptteil</SelectItem>
                      <SelectItem value="Schlussteil">Schlussteil</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Taktische Prinzipien</Label>
                  <PrincipleSelect 
                    multiple 
                    selectedValues={principles} 
                    onValuesChange={(val) => { setPrinciples(val); setIsDirty(true); }} 
                    placeholder="Taktische Prinzipien wählen..." 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Methoden & Steuerungsformen</Label>
                <ComboboxInput options={existingMethods} value={methods} onValueChange={(val) => { setMethods(val); setIsDirty(true); }} placeholder="z.B. Provokationsregeln, Zeitdruck" />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <Label className="text-sm font-semibold text-slate-800">Beschreibungstexte</Label>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200 hover:border-blue-300 gap-1.5 shadow-sm rounded-lg transition-all"
                  onClick={handleOptimizeAll}
                  disabled={isOptimizing || (!procedure.trim() && !variations.trim() && !coaching.trim() && !organization.trim())}
                >
                  {isOptimizing ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                  Texte harmonisieren (KI)
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Organisation</Label>
                <Textarea 
                  value={organization} 
                  onChange={e => { setOrganization(e.target.value); setIsDirty(true); }} 
                  placeholder="Aufbau, Spielfeldgröße, Material, Zonen..." 
                  rows={3} 
                />
                <AiCheckButton field="organization" text={organization} context="Organisation" setter={(val) => { setOrganization(val); setIsDirty(true); }} />
              </div>

              <div className="space-y-2">
                <Label>Ablauf</Label>
                <Textarea value={procedure} onChange={e => { setProcedure(e.target.value); setIsDirty(true); }} placeholder="Wie läuft die Übung ab?" rows={4} />
                <AiCheckButton field="procedure" text={procedure} context="Ablauf" setter={(val) => { setProcedure(val); setIsDirty(true); }} />
              </div>

              <div className="space-y-2">
                <Label>Variationsmöglichkeiten</Label>
                <Textarea value={variations} onChange={e => { setVariations(e.target.value); setIsDirty(true); }} placeholder="Welche Variationen gibt es?" rows={3} />
                <AiCheckButton field="variations" text={variations} context="Variationsmöglichkeiten" setter={(val) => { setVariations(val); setIsDirty(true); }} />
              </div>

              <div className="space-y-2">
                <Label>Coachingpunkte</Label>
                <Textarea value={coaching} onChange={e => { setCoaching(e.target.value); setIsDirty(true); }} placeholder="Worauf ist zu achten?" rows={3} />
                <AiCheckButton field="coaching" text={coaching} context="Coachingpunkte" setter={(val) => { setCoaching(val); setIsDirty(true); }} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {showOptimizationModal && optimizedData && (
        <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="bg-white px-6 py-4 border-b border-slate-100 flex justify-between items-start gap-4 shrink-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Wand2 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 tracking-tight leading-tight">
                    Beschreibung harmonisieren & prüfen
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Entwürfe auf Kohärenz, verständliche Sprache und einheitliche Fußball-Fachbegriffe geprüft.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowOptimizationModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Schließen"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Content (Scrollable comparison) */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/40">
              <div className="bg-white border border-slate-200/80 p-3.5 rounded-xl text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
                <ClipboardList className="w-4 h-4 shrink-0 text-slate-500 mt-0.5" />
                <span>
                  Prüfe hier die vorgeschlagenen Anpassungen. Du kannst die optimierten Texte für alle Bereiche gemeinsam übernehmen.
                </span>
              </div>

              {/* Organisation comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="bg-slate-50/70 px-4 py-2.5 border-b border-slate-100 flex justify-between items-center">
                  <span className="font-semibold text-xs text-slate-800">Organisation</span>
                  {organization.trim() !== (optimizedData.organization || "").trim() && (
                    <span className="text-[11px] font-semibold text-emerald-700">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-4 bg-slate-50/30">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">Dein Original</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-4 bg-white">
                    <span className="text-[11px] font-medium text-emerald-700 block mb-1.5">Optimierte Fassung</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Ablauf comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="bg-slate-50/70 px-4 py-2.5 border-b border-slate-100 flex justify-between items-center">
                  <span className="font-semibold text-xs text-slate-800">Ablauf</span>
                  {procedure.trim() !== optimizedData.procedure.trim() && (
                    <span className="text-[11px] font-semibold text-emerald-700">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-4 bg-slate-50/30">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">Dein Original</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-4 bg-white">
                    <span className="text-[11px] font-medium text-emerald-700 block mb-1.5">Optimierte Fassung</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Variationsmöglichkeiten comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="bg-slate-50/70 px-4 py-2.5 border-b border-slate-100 flex justify-between items-center">
                  <span className="font-semibold text-xs text-slate-800">Variationsmöglichkeiten</span>
                  {variations.trim() !== optimizedData.variations.trim() && (
                    <span className="text-[11px] font-semibold text-emerald-700">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-4 bg-slate-50/30">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">Dein Original</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-4 bg-white">
                    <span className="text-[11px] font-medium text-emerald-700 block mb-1.5">Optimierte Fassung</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Coachingpunkte comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="bg-slate-50/70 px-4 py-2.5 border-b border-slate-100 flex justify-between items-center">
                  <span className="font-semibold text-xs text-slate-800">Coachingpunkte</span>
                  {coaching.trim() !== optimizedData.coaching.trim() && (
                    <span className="text-[11px] font-semibold text-emerald-700">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-4 bg-slate-50/30">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">Dein Original</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-4 bg-white">
                    <span className="text-[11px] font-medium text-emerald-700 block mb-1.5">Optimierte Fassung</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="bg-slate-50/70 px-6 py-3.5 flex flex-col sm:flex-row gap-2 sm:justify-between items-center shrink-0 border-t border-slate-100">
              <Button 
                variant="outline" 
                onClick={() => setShowOptimizationModal(false)}
                className="w-full sm:w-auto border-slate-200 text-slate-700 hover:bg-slate-50 font-medium rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Verwerfen
              </Button>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <Button 
                  onClick={() => {
                    if (optimizedData.organization) setOrganization(optimizedData.organization);
                    if (optimizedData.procedure) setProcedure(optimizedData.procedure);
                    if (optimizedData.variations) setVariations(optimizedData.variations);
                    if (optimizedData.coaching) setCoaching(optimizedData.coaching);
                    setIsDirty(true);
                    setShowOptimizationModal(false);
                    setPopupConfig({
                      isOpen: true,
                      title: "Übernommen!",
                      message: "Die Texte wurden erfolgreich aktualisiert.",
                      type: 'success'
                    });
                  }}
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
                >
                  Alle übernehmen
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isDiscardConfirmOpen}
        onClose={() => setIsDiscardConfirmOpen(false)}
        onConfirm={() => {
          setIsDirty(false);
          setIsDiscardConfirmOpen(false);
          if (onSaveComplete) onSaveComplete();
        }}
        title="Bearbeitung abbrechen?"
        message="Möchtest du die Bearbeitung wirklich abbrechen? Deine ungespeicherten Änderungen gehen verloren."
        confirmLabel="Änderungen verwerfen"
        cancelLabel="Weiter bearbeiten"
        variant="danger"
      />

      {isSuperuser && (
        <AiScreenshotImportDialog
          isOpen={showAiScreenshotModal}
          onClose={() => setShowAiScreenshotModal(false)}
          existingElementCount={elements.length}
          onApply={handleApplyAiCanvasResult}
        />
      )}
    </div>
  );
}
