import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveExercise, getExercisesAsync } from "@/lib/db";
import { UploadCloud } from "lucide-react";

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
  const [coaching, setCoaching] = useState("");

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);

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
    if (!name || !image) {
      alert("Bitte gib einen Namen ein und lade eine Skizze hoch.");
      return;
    }

    try {
      await saveExercise({
        name, trainer, goal, type, players, phase, principle, methods, procedure, coaching, image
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
      setCoaching("");
      
      alert("Übung erfolgreich gespeichert!");
    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      alert("Es gab einen Fehler beim Speichern der Übung.");
    }
  };

  return (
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
            <Input list="trainer-options" value={trainer} onChange={e => setTrainer(e.target.value)} placeholder="z.B. Max Mustermann" />
            <datalist id="trainer-options">
              {existingTrainers.map(t => <option key={t} value={t} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label>Trainingsziel</Label>
            <Input list="goal-options" value={goal} onChange={e => setGoal(e.target.value)} placeholder="z.B. Umschaltspiel" />
            <datalist id="goal-options">
              {existingGoals.map(g => <option key={g} value={g} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label>Trainingstyp</Label>
            <Input list="type-options" value={type} onChange={e => setType(e.target.value)} placeholder="z.B. Hauptteil" />
            <datalist id="type-options">
              {existingTypes.map(t => <option key={t} value={t} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label>Spieleranzahl</Label>
            <Input value={players} onChange={e => setPlayers(e.target.value)} placeholder="z.B. 8-12" />
          </div>
          <div className="space-y-2">
            <Label>Spielphase</Label>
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
            <Input list="principle-options" value={principle} onChange={e => setPrinciple(e.target.value)} placeholder="z.B. Tiefe vor Breite" />
            <datalist id="principle-options">
              {existingPrinciples.map(p => <option key={p} value={p} />)}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label>Methoden</Label>
            <Input list="methods-options" value={methods} onChange={e => setMethods(e.target.value)} placeholder="z.B. Provokationsregeln, Zeitdruck" />
            <datalist id="methods-options">
              {existingMethods.map(m => <option key={m} value={m} />)}
            </datalist>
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
            <Label>Coaching-Punkte</Label>
            <Textarea 
              value={coaching} 
              onChange={e => setCoaching(e.target.value)} 
              placeholder="Worauf ist besonders zu achten?"
              className="min-h-[100px]"
            />
          </div>
        </div>

        <Button onClick={handleSave} className="w-full">Übung speichern</Button>
      </CardContent>
    </Card>
  );
}
