import React, { useState, useEffect } from "react";
import { subscribeToSessions, saveSession, deleteSession, updateSession, getExercisesAsync, subscribeToTeams, saveTeam } from "@/lib/db";
import { Exercise, TrainingSession, Team } from "@/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, Calendar, FileText, Search, X, Edit, Download, Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { ComboboxInput } from "@/components/ui/combobox-input";
import jsPDF from 'jspdf';

export function SessionsTab() {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  
  // Form state
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [team, setTeam] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);
  
  // New Team Password Modal State
  const [isNewTeamPasswordModalOpen, setIsNewTeamPasswordModalOpen] = useState(false);
  const [newTeamPassword, setNewTeamPassword] = useState("");
  
  // Exercise selection state
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseFilterCategory, setExerciseFilterCategory] = useState<string>("all");
  const [exerciseFilterPhase, setExerciseFilterPhase] = useState<string>("all");
  const [exerciseFilterGoal, setExerciseFilterGoal] = useState<string>("all");
  const [exerciseFilterType, setExerciseFilterType] = useState<string>("all");
  const [exerciseFilterPlayers, setExerciseFilterPlayers] = useState<string>("all");
  const [exerciseFilterPrinciple, setExerciseFilterPrinciple] = useState<string>("all");

  const [editId, setEditId] = useState<string | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [editError, setEditError] = useState(false);
  const [isEditPasswordModalOpen, setIsEditPasswordModalOpen] = useState(false);
  
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState(false);

  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportOptionsOpen, setExportOptionsOpen] = useState<string | null>(null);
  const [exercisesPerPage, setExercisesPerPage] = useState<number>(2);

  // Detail Modal State
  const [selectedSession, setSelectedSession] = useState<TrainingSession | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newIds = [...selectedExerciseIds];
    const [draggedId] = newIds.splice(draggedIndex, 1);
    newIds.splice(index, 0, draggedId);
    
    setSelectedExerciseIds(newIds);
    setDraggedIndex(null);
  };

  useEffect(() => {
    const unsubscribeSessions = subscribeToSessions((data) => {
      setSessions(data);
    });
    const unsubscribeTeams = subscribeToTeams((data) => {
      setTeams(data);
    });
    
    getExercisesAsync().then(data => setExercises(data));
    
    return () => {
      unsubscribeSessions();
      unsubscribeTeams();
    };
  }, []);

  const performSave = async (teamPasswordToSave?: string) => {
    try {
      if (team && !teams.find(t => t.name === team)) {
        await saveTeam({ name: team, password: teamPasswordToSave });
      }

      if (editId) {
        await updateSession(editId, {
          title,
          date,
          team,
          notes,
          exerciseIds: selectedExerciseIds
        });
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Trainingseinheit erfolgreich aktualisiert.",
          type: 'success'
        });
      } else {
        await saveSession({
          title,
          date,
          team,
          notes,
          exerciseIds: selectedExerciseIds
        });
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Trainingseinheit erfolgreich gespeichert.",
          type: 'success'
        });
      }

      setTitle("");
      setDate("");
      setTeam("");
      setNotes("");
      setSelectedExerciseIds([]);
      setIsCreating(false);
      setEditId(null);
    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Einheit.",
        type: 'error'
      });
    }
  };

  const handleSave = async () => {
    if (!title || !date) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Angaben",
        message: "Bitte gib mindestens einen Titel und ein Datum ein.",
        type: 'error'
      });
      return;
    }

    if (team && !teams.find(t => t.name === team)) {
      setNewTeamPassword("");
      setIsNewTeamPasswordModalOpen(true);
      return;
    }

    await performSave();
  };

  const confirmNewTeamPassword = async () => {
    setIsNewTeamPasswordModalOpen(false);
    await performSave(newTeamPassword);
  };

  const confirmDelete = async () => {
    const session = sessions.find(s => s.id === deleteId);
    if (!session) return;

    let expectedPassword = "1912";
    if (session.team) {
      const teamObj = teams.find(t => t.name === session.team);
      if (teamObj && teamObj.password) {
        expectedPassword = teamObj.password;
      }
    }

    if (deletePassword === expectedPassword) {
      if (deleteId) {
        await deleteSession(deleteId);
      }
      setDeleteId(null);
      setDeletePassword("");
      setDeleteError(false);
    } else {
      setDeleteError(true);
    }
  };

  const handleEditClick = (session: TrainingSession) => {
    setEditId(session.id);
    setEditPassword("");
    setEditError(false);
    setIsEditPasswordModalOpen(true);
  };

  const confirmEditPassword = () => {
    const session = sessions.find(s => s.id === editId);
    if (!session) return;

    let expectedPassword = "1912";
    if (session.team) {
      const teamObj = teams.find(t => t.name === session.team);
      if (teamObj && teamObj.password) {
        expectedPassword = teamObj.password;
      }
    }

    if (editPassword === expectedPassword) {
      setTitle(session.title);
      setDate(session.date);
      setTeam(session.team || "");
      setNotes(session.notes);
      setSelectedExerciseIds(session.exerciseIds || []);
      setIsCreating(true);
      setIsEditPasswordModalOpen(false);
    } else {
      setEditError(true);
    }
  };

  const downloadSessionPDF = async (session: TrainingSession, perPage: number) => {
    setExportingId(session.id);
    setExportOptionsOpen(null);
    
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      let yPos = margin;

      // Title Page
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(28);
      const titleLines = pdf.splitTextToSize(session.title, pageWidth - 2 * margin);
      pdf.text(titleLines, margin, yPos);
      yPos += (titleLines.length * 10) + 5;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(14);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`Datum: ${session.date}`, margin, yPos);
      yPos += 15;

      if (session.notes) {
        pdf.setTextColor(0, 0, 0);
        pdf.setFontSize(12);
        const noteLines = pdf.splitTextToSize(session.notes, pageWidth - 2 * margin);
        pdf.text(noteLines, margin, yPos);
      }

      // Exercises
      const sessionExercises = (session.exerciseIds || []).map(id => exercises.find(e => e.id === id)).filter(Boolean) as Exercise[];
      
      if (sessionExercises.length > 0) {
        pdf.addPage();
      }

      const exerciseHeight = (pageHeight - 2 * margin) / perPage;

      sessionExercises.forEach((ex, index) => {
        if (index > 0 && index % perPage === 0) {
          pdf.addPage();
        }

        const currentY = margin + ((index % perPage) * exerciseHeight);
        let exYPos = currentY;

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(16);
        pdf.setTextColor(0, 0, 0);
        pdf.text(ex.name, margin, exYPos);
        exYPos += 8;

        let textX = margin;
        let textY = exYPos;

        if (ex.image) {
          try {
            const imgProps = pdf.getImageProperties(ex.image);
            const maxImgWidth = (pageWidth - 2 * margin) / 2;
            const maxImgHeight = exerciseHeight - 20;
            
            let imgWidth = maxImgWidth;
            let imgHeight = (imgProps.height * imgWidth) / imgProps.width;
            
            if (imgHeight > maxImgHeight) {
              imgHeight = maxImgHeight;
              imgWidth = (imgProps.width * imgHeight) / imgProps.height;
            }
            
            let imgFormat = 'PNG';
            if (ex.image.startsWith('data:image/jpeg')) imgFormat = 'JPEG';
            else if (ex.image.startsWith('data:image/webp')) imgFormat = 'WEBP';
            
            pdf.addImage(ex.image, imgFormat, margin, exYPos, imgWidth, imgHeight);
            textX = margin + maxImgWidth + 10;
          } catch (e) {
            console.error("Error adding image", e);
          }
        }

        // Text next to image (or below name if no image)
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        
        const addText = (label: string, val: string) => {
          if (!val) return;
          pdf.setFont("helvetica", "bold");
          pdf.text(label, textX, textY);
          pdf.setFont("helvetica", "normal");
          const lines = pdf.splitTextToSize(val, pageWidth - textX - margin);
          pdf.text(lines, textX, textY + 5);
          textY += 5 + (lines.length * 5);
        };

        addText("Ziel:", ex.goal);
        addText("Ablauf:", ex.procedure);
        addText("Variationsmöglichkeiten:", ex.variations || "");
        addText("Coachingpunkte:", ex.coaching || "");
      });

      pdf.save(`${session.title.replace(/\s+/g, '_')}.pdf`);
    } catch (error) {
      console.error("Fehler beim PDF Export:", error);
      alert("Es gab einen Fehler beim Erstellen der PDF.");
    } finally {
      setExportingId(null);
    }
  };

  const filteredExercises = exercises.filter(ex => {
    const searchLower = exerciseSearch.toLowerCase();
    const matchesSearch = (
      ex.name.toLowerCase().includes(searchLower) ||
      ex.goal.toLowerCase().includes(searchLower) ||
      ex.phase.toLowerCase().includes(searchLower) ||
      ex.type.toLowerCase().includes(searchLower) ||
      ex.principle.toLowerCase().includes(searchLower) ||
      (ex.trainer && ex.trainer.toLowerCase().includes(searchLower))
    );
    const matchesCategory = exerciseFilterCategory && exerciseFilterCategory !== "all" ? (ex as any).category?.trim() === exerciseFilterCategory : true;
    const matchesPhase = exerciseFilterPhase && exerciseFilterPhase !== "all" ? ex.phase?.trim() === exerciseFilterPhase : true;
    const matchesGoal = exerciseFilterGoal && exerciseFilterGoal !== "all" ? ex.goal?.trim() === exerciseFilterGoal : true;
    const matchesType = exerciseFilterType && exerciseFilterType !== "all" ? ex.type?.trim() === exerciseFilterType : true;
    const matchesPlayers = exerciseFilterPlayers && exerciseFilterPlayers !== "all" ? ex.players?.trim() === exerciseFilterPlayers : true;
    const matchesPrinciple = exerciseFilterPrinciple && exerciseFilterPrinciple !== "all" ? ex.principle?.trim() === exerciseFilterPrinciple : true;
    
    return matchesSearch && matchesCategory && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple;
  });

  const uniqueCategories = Array.from(new Set(exercises.map(e => (e as any).category?.trim()).filter(Boolean))) as string[];
  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase?.trim()).filter(Boolean))) as string[];
  const uniqueGoals = Array.from(new Set(exercises.map(e => e.goal?.trim()).filter(Boolean))) as string[];
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type?.trim()).filter(Boolean))) as string[];
  const uniquePlayers = Array.from(new Set(exercises.map(e => e.players?.trim()).filter(Boolean))) as string[];
  const uniquePrinciples = Array.from(new Set(exercises.map(e => e.principle?.trim()).filter(Boolean))) as string[];

  const [filterTeam, setFilterTeam] = useState<string>("");
  const [filterStartDate, setFilterStartDate] = useState<string>("");
  const [filterEndDate, setFilterEndDate] = useState<string>("");

  const filteredSessions = sessions.filter(session => {
    if (filterTeam && session.team !== filterTeam) return false;
    if (filterStartDate && session.date < filterStartDate) return false;
    if (filterEndDate && session.date > filterEndDate) return false;
    return true;
  });

  const uniqueTeams = Array.from(new Set(sessions.map(s => s.team).filter(Boolean))) as string[];

  return (
    <div className="space-y-8">
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Trainingseinheiten</h2>
          <p className="text-muted-foreground">Plane deine Trainings und kombiniere Übungen.</p>
        </div>
        {!isCreating && (
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto flex-wrap">
            <select
              className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
            >
              <option value="">Alle Mannschaften</option>
              {uniqueTeams.map(team => (
                <option key={team} value={team}>{team}</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                className="w-full sm:w-auto"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                title="Startdatum"
              />
              <span className="text-slate-400">-</span>
              <Input
                type="date"
                className="w-full sm:w-auto"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                title="Enddatum"
              />
            </div>
            <Button onClick={() => setIsCreating(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 w-full sm:w-auto">
              <Plus size={16} /> Neue Einheit planen
            </Button>
          </div>
        )}
      </div>

      {isCreating ? (
        <Card className="border-emerald-200 shadow-md">
          <CardHeader className="bg-emerald-50/50 border-b border-emerald-100 pb-4">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-xl text-emerald-900">Neue Trainingseinheit</CardTitle>
                <CardDescription>Erstelle einen neuen Trainingsplan.</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsCreating(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Titel der Einheit *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="z.B. Umschaltspiel Fokus" />
              </div>
              <div className="space-y-2">
                <Label>Datum *</Label>
                <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Mannschaft</Label>
                <ComboboxInput 
                  options={teams.map(t => t.name)} 
                  value={team} 
                  onValueChange={setTeam} 
                  placeholder="z.B. U19" 
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notizen / Schwerpunkte</Label>
              <Textarea 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                placeholder="Was ist das Hauptziel dieser Einheit? Worauf soll besonders geachtet werden?"
                className="min-h-[100px]"
              />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-base">Ausgewählte Übungen</Label>
                <Dialog open={isExerciseModalOpen} onOpenChange={setIsExerciseModalOpen}>
                  <DialogTrigger render={<Button variant="outline" size="sm" className="gap-2" />}>
                    <Plus size={14} /> Übung hinzufügen
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col">
                    <DialogHeader>
                      <DialogTitle>Übung auswählen</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col gap-3 mb-4">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <Input 
                          placeholder="Übungen durchsuchen..." 
                          value={exerciseSearch}
                          onChange={(e) => setExerciseSearch(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterCategory}
                          onChange={(e) => setExerciseFilterCategory(e.target.value)}
                        >
                          <option value="all">Alle Kategorien</option>
                          {uniqueCategories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterPhase}
                          onChange={(e) => setExerciseFilterPhase(e.target.value)}
                        >
                          <option value="all">Alle Phasen</option>
                          {uniquePhases.map(phase => (
                            <option key={phase} value={phase}>{phase}</option>
                          ))}
                        </select>
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterGoal}
                          onChange={(e) => setExerciseFilterGoal(e.target.value)}
                        >
                          <option value="all">Alle Ziele</option>
                          {uniqueGoals.map(goal => (
                            <option key={goal} value={goal}>{goal}</option>
                          ))}
                        </select>
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterType}
                          onChange={(e) => setExerciseFilterType(e.target.value)}
                        >
                          <option value="all">Alle Typen</option>
                          {uniqueTypes.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterPlayers}
                          onChange={(e) => setExerciseFilterPlayers(e.target.value)}
                        >
                          <option value="all">Alle Spieleranzahlen</option>
                          {uniquePlayers.map(players => (
                            <option key={players} value={players}>{players}</option>
                          ))}
                        </select>
                        <select
                          className="px-3 py-2 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          value={exerciseFilterPrinciple}
                          onChange={(e) => setExerciseFilterPrinciple(e.target.value)}
                        >
                          <option value="all">Alle Prinzipien</option>
                          {uniquePrinciples.map(principle => (
                            <option key={principle} value={principle}>{principle}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <ScrollArea className="flex-1 -mx-6 px-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4">
                        {filteredExercises.map(ex => (
                          <div 
                            key={ex.id} 
                            className={`border rounded-lg p-3 cursor-pointer transition-all flex gap-3 ${selectedExerciseIds.includes(ex.id) ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-emerald-300'}`}
                            onClick={() => {
                              if (selectedExerciseIds.includes(ex.id)) {
                                setSelectedExerciseIds(prev => prev.filter(id => id !== ex.id));
                              } else {
                                setSelectedExerciseIds(prev => [...prev, ex.id]);
                              }
                            }}
                          >
                            <div className="w-16 h-16 rounded bg-white border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                              <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-sm text-slate-900 line-clamp-1">{ex.name}</h4>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-1">{ex.goal}</p>
                              {selectedExerciseIds.includes(ex.id) && (
                                <span className="inline-block mt-1 text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">Ausgewählt</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                    <DialogFooter className="pt-4 border-t">
                      <Button onClick={() => setIsExerciseModalOpen(false)}>Fertig</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {selectedExerciseIds.length === 0 ? (
                <div className="text-center p-8 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-500">
                  Noch keine Übungen hinzugefügt.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedExerciseIds.map((id, index) => {
                    const ex = exercises.find(e => e.id === id);
                    if (!ex) return null;
                    return (
                      <div 
                        key={`${id}-${index}`} 
                        className={`flex items-center justify-between p-3 border rounded-lg bg-white shadow-sm cursor-move transition-colors ${draggedIndex === index ? 'opacity-50 border-emerald-500' : 'border-slate-200 hover:border-emerald-200'}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDrop={(e) => handleDrop(e, index)}
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-500 shrink-0">
                            {index + 1}
                          </div>
                          <div className="w-12 h-12 rounded bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                            <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-sm text-slate-900">{ex.name}</h4>
                            <p className="text-xs text-slate-500">{ex.phase} • {ex.goal}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="text-slate-400 hover:text-red-500" onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsCreating(false)}>Abbrechen</Button>
              <Button onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Einheit speichern
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSessions.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-white rounded-xl border border-slate-200 shadow-sm">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">Keine Trainingseinheiten gefunden</h3>
              <p className="text-slate-500 mb-4">Passe deine Filter an oder erstelle eine neue Einheit.</p>
              <Button onClick={() => setIsCreating(true)} variant="outline">Erste Einheit erstellen</Button>
            </div>
          ) : (
            filteredSessions.map(session => (
              <Card key={session.id} className="overflow-hidden flex flex-col cursor-pointer hover:border-emerald-300 transition-colors" onClick={() => { setSelectedSession(session); setCurrentExerciseIndex(0); }}>
                <CardHeader className="bg-slate-50 border-b border-slate-100 pb-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg text-slate-900 line-clamp-1">{session.title}</CardTitle>
                      {session.team && <p className="text-sm text-slate-500 font-medium">{session.team}</p>}
                      <CardDescription className="flex items-center gap-1 mt-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(session.date).toLocaleDateString('de-DE', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}
                      </CardDescription>
                    </div>
                    <div className="flex gap-1 -mt-1 -mr-2" onClick={e => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" onClick={() => setExportOptionsOpen(session.id)}>
                        {exportingId === session.id ? <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
                      </Button>
                      <Dialog open={exportOptionsOpen === session.id} onOpenChange={(open) => !open && setExportOptionsOpen(null)}>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>PDF Export Optionen</DialogTitle>
                          </DialogHeader>
                          <div className="py-4 space-y-4">
                            <Label>Übungen pro Seite</Label>
                            <div className="flex gap-4">
                              {[1, 2, 4].map(num => (
                                <Button
                                  key={num}
                                  variant={exercisesPerPage === num ? "default" : "outline"}
                                  onClick={() => setExercisesPerPage(num)}
                                  className="flex-1"
                                >
                                  {num}
                                </Button>
                              ))}
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setExportOptionsOpen(null)}>Abbrechen</Button>
                            <Button onClick={() => downloadSessionPDF(session, exercisesPerPage)}>Exportieren</Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600" onClick={() => handleEditClick(session)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => setDeleteId(session.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 flex-1 flex flex-col">
                  {session.notes && (
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1"><FileText className="w-3 h-3"/> Notizen</p>
                      <p className="text-sm text-slate-700 line-clamp-3">{session.notes}</p>
                    </div>
                  )}
                  
                  <div className="mt-auto">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Übungen ({session.exerciseIds.length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {session.exerciseIds.slice(0, 5).map((id, idx) => {
                        const ex = exercises.find(e => e.id === id);
                        return ex ? (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center" title={ex.name}>
                            <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                          </div>
                        ) : (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-400">?</div>
                        );
                      })}
                      {session.exerciseIds.length > 5 && (
                        <div className="w-8 h-8 rounded bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-medium text-slate-500">
                          +{session.exerciseIds.length - 5}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Einheit löschen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-600">Bitte gib das Passwort ein, um diese Trainingseinheit endgültig zu löschen.</p>
            <Input 
              type="password" 
              placeholder="Passwort" 
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmDelete()}
            />
            {deleteError && <p className="text-sm text-red-500">Falsches Passwort!</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteId(null); setDeletePassword(""); setDeleteError(false); }}>Abbrechen</Button>
            <Button variant="destructive" onClick={confirmDelete}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditPasswordModalOpen} onOpenChange={setIsEditPasswordModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Passwort erforderlich</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-500">Bitte gib das Passwort ein, um diese Einheit zu bearbeiten.</p>
            <Input 
              type="password" 
              placeholder="Passwort" 
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmEditPassword()}
            />
            {editError && <p className="text-sm text-red-500">Falsches Passwort.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditPasswordModalOpen(false)}>Abbrechen</Button>
            <Button onClick={confirmEditPassword}>Weiter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewTeamPasswordModalOpen} onOpenChange={setIsNewTeamPasswordModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Neue Mannschaft erstellen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-500">Du erstellst eine neue Mannschaft ({team}). Bitte vergib ein Passwort, um zukünftig die Einheiten dieser Mannschaft zu schützen.</p>
            <Input 
              type="password" 
              placeholder="Passwort für die Mannschaft" 
              value={newTeamPassword}
              onChange={(e) => setNewTeamPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmNewTeamPassword()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsNewTeamPasswordModalOpen(false)}>Abbrechen</Button>
            <Button onClick={confirmNewTeamPassword}>Speichern</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Session Detail Modal */}
      <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
        <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] h-[95vh] md:h-[85vh] p-0 flex flex-col overflow-hidden bg-slate-50">
          {selectedSession && (
            <>
              <DialogHeader className="p-4 md:p-6 bg-white border-b border-slate-100 shrink-0">
                <div className="flex justify-between items-start pr-8">
                  <div>
                    <DialogTitle className="text-xl md:text-2xl font-bold text-slate-900">{selectedSession.title}</DialogTitle>
                    <div className="flex items-center gap-3 mt-2 text-sm text-slate-500">
                      <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {new Date(selectedSession.date).toLocaleDateString('de-DE')}</span>
                      {selectedSession.team && <span className="font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{selectedSession.team}</span>}
                    </div>
                  </div>
                </div>
              </DialogHeader>
              
              <div className="flex-1 overflow-hidden flex flex-col relative">
                {/* Main Content Area */}
                <div 
                  className="flex-1 overflow-y-auto p-4 md:p-6 relative"
                  onTouchStart={(e) => {
                    const touch = e.touches[0];
                    (window as any).touchStartX = touch.clientX;
                  }}
                  onTouchEnd={(e) => {
                    const touch = e.changedTouches[0];
                    const touchEndX = touch.clientX;
                    const touchStartX = (window as any).touchStartX;
                    if (touchStartX - touchEndX > 50) {
                      // Swipe left
                      if (currentExerciseIndex < selectedSession.exerciseIds.length - 1) {
                        setCurrentExerciseIndex(prev => prev + 1);
                      }
                    } else if (touchEndX - touchStartX > 50) {
                      // Swipe right
                      if (currentExerciseIndex > 0) {
                        setCurrentExerciseIndex(prev => prev - 1);
                      }
                    }
                  }}
                >
                  {/* Navigation Arrows */}
                  <div className="flex justify-between items-center mb-4 sticky top-0 bg-slate-50 z-10 py-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentExerciseIndex(prev => Math.max(0, prev - 1))}
                      disabled={currentExerciseIndex === 0}
                    >
                      Zurück
                    </Button>
                    <span className="text-sm font-medium text-slate-600">
                      {currentExerciseIndex + 1} / {selectedSession.exerciseIds.length}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentExerciseIndex(prev => Math.min(selectedSession.exerciseIds.length - 1, prev + 1))}
                      disabled={currentExerciseIndex === selectedSession.exerciseIds.length - 1}
                    >
                      Weiter
                    </Button>
                  </div>

                  {selectedSession.exerciseIds.length > 0 ? (
                    (() => {
                      const ex = exercises.find(e => e.id === selectedSession.exerciseIds[currentExerciseIndex]);
                      if (!ex) return <div className="text-center text-slate-500 mt-10">Übung nicht gefunden</div>;
                      return (
                        <div className="w-full mx-auto space-y-6">
                          <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-slate-900">{currentExerciseIndex + 1}. {ex.name}</h2>
                            <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium">{ex.phase}</span>
                          </div>
                          <div className="space-y-8">
                            <div className="flex flex-col lg:flex-row gap-8 items-start">
                              {/* Left Column: Image */}
                              {ex.image && (
                                <div className="lg:w-1/2 shrink-0 flex justify-center">
                                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                                    <img src={ex.image} alt={ex.name} className="max-w-full max-h-[200px] object-contain" />
                                  </div>
                                </div>
                              )}

                              {/* Right Column: Details Grid */}
                              <div className={ex.image ? "lg:w-1/2" : "w-full"}>
                                <div className="grid grid-cols-2 gap-4">
                                  {ex.goal && (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Target className="w-4 h-4" /> Trainingsziel</span>
                                      <span className="font-medium text-slate-900">{ex.goal}</span>
                                    </div>
                                  )}
                                  {ex.type && (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Activity className="w-4 h-4" /> Trainingstyp</span>
                                      <span className="font-medium text-slate-900">{ex.type}</span>
                                    </div>
                                  )}
                                  {ex.players && (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Users className="w-4 h-4" /> Spieleranzahl</span>
                                      <span className="font-medium text-slate-900">{ex.players}</span>
                                    </div>
                                  )}
                                  {ex.phase && (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><RefreshCcw className="w-4 h-4" /> Trainingsphase</span>
                                      <span className="font-medium text-slate-900">{ex.phase}</span>
                                    </div>
                                  )}
                                  {ex.principle && (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> Prinzip</span>
                                      <span className="font-medium text-slate-900">{ex.principle}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Full Width: Text Areas */}
                            <div className="space-y-6 pb-6">
                              {ex.procedure && (
                                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                                  <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs"><ClipboardList className="w-4 h-4" /></div>
                                    Ablauf
                                  </h3>
                                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{ex.procedure}</p>
                                </div>
                              )}
                              {ex.variations && (
                                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                                  <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs">🔄</div>
                                    Variationsmöglichkeiten
                                  </h3>
                                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{ex.variations}</p>
                                </div>
                              )}
                              {ex.coaching && (
                                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                                  <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs"><Megaphone className="w-4 h-4" /></div>
                                    Coachingpunkte
                                  </h3>
                                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{ex.coaching}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-center text-slate-500 mt-10">Keine Übungen in dieser Einheit.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
