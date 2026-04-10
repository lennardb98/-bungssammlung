import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { saveExercise, updateExercise, getExercisesAsync } from "@/lib/db";
import { DesignerToolbar } from "./designer/DesignerToolbar";
import { DesignerCanvas } from "./designer/DesignerCanvas";
import { Save, Layout, ClipboardList, FolderOpen, Users, Target } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { Exercise } from "@/types";

interface DesignerTabProps {
  editExercise?: Exercise | null;
  onSaveComplete?: () => void;
}

export function DesignerTab({ editExercise, onSaveComplete }: DesignerTabProps) {
  // Canvas State
  const [elements, setElements] = useState<any[]>([]);
  const [selectedTool, setSelectedTool] = useState('select');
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

  // Form State
  const [name, setName] = useState("");
  const [trainer, setTrainer] = useState("");
  const [goal, setGoal] = useState("");
  const [type, setType] = useState("");
  const [players, setPlayers] = useState("");
  const [phase, setPhase] = useState("");
  const [principle, setPrinciple] = useState("");
  const [methods, setMethods] = useState("");
  const [procedure, setProcedure] = useState("");
  const [variations, setVariations] = useState("");
  const [coaching, setCoaching] = useState("");

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const canvasRef = useRef<any>(null);

  useEffect(() => {
    const loadData = async () => {
      const exercises = await getExercisesAsync();
      setExistingTypes(Array.from(new Set(exercises.map(e => e.type).filter(Boolean))));
      setExistingPrinciples(Array.from(new Set(exercises.map(e => e.principle).filter(Boolean))));
      setExistingMethods(Array.from(new Set(exercises.map(e => e.methods).filter(Boolean))));
      setExistingTrainers(Array.from(new Set(exercises.map(e => e.trainer).filter(Boolean))) as string[]);
      setExistingGoals(Array.from(new Set(exercises.map(e => e.goal).filter(Boolean))));
    };
    loadData();
  }, []);

  useEffect(() => {
    if (editExercise) {
      setName(editExercise.name || "");
      setTrainer(editExercise.trainer || "");
      setGoal(editExercise.goal || "");
      setType(editExercise.type || "");
      setPlayers(editExercise.players || "");
      setPhase(editExercise.phase || "");
      setPrinciple(editExercise.principle || "");
      setMethods(editExercise.methods || "");
      setProcedure(editExercise.procedure || "");
      setVariations(editExercise.variations || "");
      setCoaching(editExercise.coaching || "");
      
      if (editExercise.canvasState) {
        try {
          const parsedElements = JSON.parse(editExercise.canvasState);
          setElements(parsedElements);
        } catch (e) {
          console.error("Failed to parse canvas state", e);
        }
      } else {
        setElements([]);
      }
    }
  }, [editExercise]);

  const handleSaveToDatabase = async () => {
    if (!name || !trainer || !goal || !type || !players || !phase || !principle || !procedure || !coaching) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Angaben",
        message: "Bitte fülle alle Felder aus, bevor du die Übung speicherst.",
        type: 'error'
      });
      return;
    }

    const image = canvasRef.current?.toDataURL();
    const imageCropped = canvasRef.current?.toCroppedDataURL();
    if (!image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Fehler beim Erstellen der Grafik.",
        type: 'error'
      });
      return;
    }

    const canvasState = JSON.stringify(elements);

    try {
      if (editExercise) {
        await updateExercise(editExercise.id, {
          name, trainer, goal, type, players, phase, principle, methods, procedure, variations, coaching, image, imageCropped, canvasState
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
          name, trainer, goal, type, players, phase, principle, methods, procedure, variations, coaching, image, imageCropped, canvasState
        });
        // Reset form
        setName("");
        setTrainer("");
        setGoal("");
        setType("");
        setPlayers("");
        setPhase("");
        setPrinciple("");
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
      }

      if (type && !existingTypes.includes(type)) setExistingTypes(prev => [...prev, type]);
      if (principle && !existingPrinciples.includes(principle)) setExistingPrinciples(prev => [...prev, principle]);
      if (methods && !existingMethods.includes(methods)) setExistingMethods(prev => [...prev, methods]);
      if (trainer && !existingTrainers.includes(trainer)) setExistingTrainers(prev => [...prev, trainer]);
      if (goal && !existingGoals.includes(goal)) setExistingGoals(prev => [...prev, goal]);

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
          />
        </div>

        {/* Right Column: Form */}
        <div className="w-full xl:w-[400px] shrink-0">
          <Card>
            <CardHeader>
              <CardTitle>Übungsdetails</CardTitle>
              <CardDescription>Fülle die Informationen für die Datenbank aus.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Name der Übung *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="z.B. 4v4 auf 2 Tore" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainer</Label>
                  <ComboboxInput options={existingTrainers} value={trainer} onValueChange={setTrainer} placeholder="Wählen..." />
                </div>
                <div className="space-y-2">
                  <Label>Spieleranzahl</Label>
                  <Input value={players} onChange={e => setPlayers(e.target.value)} placeholder="z.B. 8-12" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsziel</Label>
                  <ComboboxInput options={existingGoals} value={goal} onValueChange={setGoal} placeholder="Wählen..." />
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
                  <Label>Spielprinzip</Label>
                  <ComboboxInput options={existingPrinciples} value={principle} onValueChange={setPrinciple} placeholder="Wählen..." />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Ablauf</Label>
                <Textarea value={procedure} onChange={e => setProcedure(e.target.value)} placeholder="Wie läuft die Übung ab?" rows={4} />
              </div>

              <div className="space-y-2">
                <Label>Variationsmöglichkeiten (Optional)</Label>
                <Textarea value={variations} onChange={e => setVariations(e.target.value)} placeholder="Welche Variationen gibt es?" rows={3} />
              </div>

              <div className="space-y-2">
                <Label>Coachingpunkte</Label>
                <Textarea value={coaching} onChange={e => setCoaching(e.target.value)} placeholder="Worauf ist zu achten?" rows={3} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
