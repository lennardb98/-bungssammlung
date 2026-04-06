import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { saveExercise, getExercisesAsync } from "@/lib/db";
import { UploadCloud, Save } from "lucide-react";
import { Popup } from "@/components/ui/Popup";

export function UploadTab() {
  const [image, setImage] = useState<string>("");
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
    if (!name || !trainer || !goal || !type || !players || !phase || !principle || !procedure || !coaching || !image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Angaben",
        message: "Bitte fülle alle Felder aus und lade eine Skizze hoch, bevor du die Übung speicherst.",
        type: 'error'
      });
      return;
    }

    try {
      await saveExercise({
        name, trainer, goal, type, players, phase, principle, methods, procedure, variations, coaching, image
      });

      if (type && !existingTypes.includes(type)) setExistingTypes(prev => [...prev, type]);
      if (principle && !existingPrinciples.includes(principle)) setExistingPrinciples(prev => [...prev, principle]);
      if (methods && !existingMethods.includes(methods)) setExistingMethods(prev => [...prev, methods]);
      if (trainer && !existingTrainers.includes(trainer)) setExistingTrainers(prev => [...prev, trainer]);
      if (goal && !existingGoals.includes(goal)) setExistingGoals(prev => [...prev, goal]);

      // Reset form
      setImage("");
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
      <CardHeader>
        <CardTitle>Neue Übung anlegen</CardTitle>
        <CardDescription>Lade eine Skizze hoch und ergänze die Kategorien.</CardDescription>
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
            <Label>Trainingsziel</Label>
            <ComboboxInput options={existingGoals} value={goal} onValueChange={setGoal} placeholder="z.B. Umschaltspiel" />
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
            <Label>Trainingsphase</Label>
            <Select value={phase} onValueChange={setPhase}>
              <SelectTrigger><SelectValue placeholder="Phase wählen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Ballbesitz">Ballbesitz</SelectItem>
                <SelectItem value="Gegnerischer Ballbesitz">Gegnerischer Ballbesitz</SelectItem>
                <SelectItem value="Umschalten Offensive">Umschalten Offensive</SelectItem>
                <SelectItem value="Umschalten Defensive">Umschalten Defensive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Prinzip</Label>
            <ComboboxInput options={existingPrinciples} value={principle} onValueChange={setPrinciple} placeholder="z.B. Tiefe vor Breite" />
          </div>
          <div className="space-y-2">
            <Label>Methoden</Label>
            <ComboboxInput options={existingMethods} value={methods} onValueChange={setMethods} placeholder="z.B. Provokationsregeln, Zeitdruck" />
          </div>
        </div>

        <div className="space-y-4">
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
    </>
  );
}
