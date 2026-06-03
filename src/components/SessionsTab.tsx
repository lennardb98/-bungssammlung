import React, { useState, useEffect } from "react";
import { subscribeToSessions, saveSession, deleteSession, updateSession, subscribeToExercises, subscribeToTeams, saveTeam, subscribeToUsers } from "@/lib/db";
import { Exercise, TrainingSession, Team, UserProfile } from "@/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, Calendar, FileText, Search, X, Edit, Download, Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, Share2, Clock } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { useAuth } from "./AuthProvider";

export function SessionsTab() {
  const { user, profile, isSuperuser, isAdmin } = useAuth();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  
  // Form state
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [team, setTeam] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<(string | string[])[]>([]);
  const [exerciseNotes, setExerciseNotes] = useState<Record<string, string>>({});
  const [exerciseDurations, setExerciseDurations] = useState<Record<string, number>>({});
  
  // New Team Password Modal State
  const [isNewTeamPasswordModalOpen, setIsNewTeamPasswordModalOpen] = useState(false);
  const [newTeamPassword, setNewTeamPassword] = useState("");
  
  // Exercise selection state
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState(false);
  const [splitTarget, setSplitTarget] = useState<{ index: number, splitIdx: number } | null>(null);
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

  // Detail Modal State
  const [selectedSession, setSelectedSession] = useState<TrainingSession | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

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
    const unsubscribeUsers = subscribeToUsers(setAllUsers);
    
    const unsubscribeEx = subscribeToExercises(setExercises);
    
    return () => {
      unsubscribeSessions();
      unsubscribeTeams();
      unsubscribeUsers();
      unsubscribeEx();
    };
  }, []);

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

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
          exerciseIds: selectedExerciseIds,
          exerciseNotes,
          exerciseDurations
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
          exerciseIds: selectedExerciseIds,
          exerciseNotes,
          exerciseDurations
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
      setExerciseNotes({});
      setExerciseDurations({});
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
      setExerciseNotes(session.exerciseNotes || {});
      setExerciseDurations(session.exerciseDurations || {});
      setIsCreating(true);
      setIsEditPasswordModalOpen(false);
    } else {
      setEditError(true);
    }
  };

  const filteredExercises = exercises.filter(ex => {
    const searchLower = exerciseSearch.toLowerCase();
    const matchesSearch = (
      ex.name.toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.goal) ? ex.goal.join(" ") : ex.goal).toLowerCase().includes(searchLower) ||
      ex.phase.toLowerCase().includes(searchLower) ||
      ex.type.toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.principle) ? ex.principle.join(" ") : ex.principle).toLowerCase().includes(searchLower) ||
      (getTrainerName(ex).toLowerCase().includes(searchLower))
    );
    const matchesCategory = exerciseFilterCategory && exerciseFilterCategory !== "all" ? (ex as any).category?.trim() === exerciseFilterCategory : true;
    const matchesPhase = exerciseFilterPhase && exerciseFilterPhase !== "all" ? ex.phase?.trim() === exerciseFilterPhase : true;
    const matchesGoal = exerciseFilterGoal && exerciseFilterGoal !== "all" ? (Array.isArray(ex.goal) ? ex.goal.includes(exerciseFilterGoal) : ex.goal?.trim() === exerciseFilterGoal) : true;
    const matchesType = exerciseFilterType && exerciseFilterType !== "all" ? ex.type?.trim() === exerciseFilterType : true;
    const matchesPlayers = exerciseFilterPlayers && exerciseFilterPlayers !== "all" ? ex.players?.trim() === exerciseFilterPlayers : true;
    const matchesPrinciple = exerciseFilterPrinciple && exerciseFilterPrinciple !== "all" ? (Array.isArray(ex.principle) ? ex.principle.includes(exerciseFilterPrinciple) : ex.principle?.trim() === exerciseFilterPrinciple) : true;
    
    return matchesSearch && matchesCategory && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple;
  });

  const uniqueCategories = Array.from(new Set(exercises.map(e => (e as any).category?.trim()).filter(Boolean))) as string[];
  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase?.trim()).filter(Boolean))) as string[];
  const uniqueGoals = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[];
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type?.trim()).filter(Boolean))) as string[];
  const uniquePlayers = Array.from(new Set(exercises.map(e => e.players?.trim()).filter(Boolean))) as string[];
  const uniquePrinciples = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])))).filter(Boolean) as string[];

  const [filterTeam, setFilterTeam] = useState<string>("");
  const [filterStartDate, setFilterStartDate] = useState<string>("");
  const [filterEndDate, setFilterEndDate] = useState<string>("");

  const filteredSessions = sessions.filter(session => {
    // Role-based visibility logic
    const isCreator = session.createdBy === user?.uid;
    const isVisibleViaPermissions = profile?.visibleTrainers?.includes(session.createdBy || "");
    const canSeeAll = profile?.canSeeAllSessions;
    
    const canSee = isSuperuser || isAdmin || canSeeAll || isCreator || isVisibleViaPermissions;
    
    if (!canSee) return false;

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
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedExerciseIds(prev => [...prev, ["", ""]])}>
                    <Users size={14} /> Gruppen-Split
                  </Button>
                  <Button variant="outline" size="sm" className="gap-2 text-blue-600 border-blue-200 hover:bg-blue-50" onClick={() => setSelectedExerciseIds(prev => [...prev, `text:Abschluss: Freies Spiel` ])}>
                    <FileText size={14} /> Freitext hinzufügen
                  </Button>
                  <Dialog open={isExerciseModalOpen} onOpenChange={setIsExerciseModalOpen}>
                    <DialogTrigger render={<Button variant="outline" size="sm" className="gap-2" />}>
                      <Plus size={14} /> Übung hinzufügen
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] h-[90vh] max-h-[90vh] flex flex-col overflow-hidden">
                      <DialogHeader className="shrink-0">
                        <DialogTitle>Übung auswählen</DialogTitle>
                      </DialogHeader>
                    <div className="flex flex-col gap-3 mb-4 shrink-0">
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
                    <ScrollArea className="flex-1 -mx-6 px-6 overflow-y-auto">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                        {filteredExercises.map(ex => {
                          const isSelected = splitTarget 
                            ? false 
                            : selectedExerciseIds.some(item => Array.isArray(item) ? item.includes(ex.id) : item === ex.id);
                          
                          return (
                          <div 
                            key={ex.id} 
                            className={`border rounded-lg p-3 cursor-pointer transition-all flex gap-3 ${isSelected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-emerald-300'}`}
                            onClick={() => {
                              if (splitTarget) {
                                setSelectedExerciseIds(prev => {
                                  const newIds = [...prev];
                                  const split = [...(newIds[splitTarget.index] as string[])];
                                  split[splitTarget.splitIdx] = ex.id;
                                  newIds[splitTarget.index] = split;
                                  return newIds;
                                });
                                setSplitTarget(null);
                                setIsExerciseModalOpen(false);
                              } else {
                                if (isSelected) {
                                  setSelectedExerciseIds(prev => prev.map(item => {
                                    if (Array.isArray(item)) return item.map(id => id === ex.id ? "" : id);
                                    return item;
                                  }).filter(item => item !== ex.id));
                                } else {
                                  setSelectedExerciseIds(prev => [...prev, ex.id]);
                                }
                              }
                            }}
                          >
                            <div className="w-16 h-16 rounded bg-white border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                              <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-semibold text-sm text-slate-900 line-clamp-1">{ex.name}</h4>
                                {ex.isHidden && (
                                  <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold uppercase">Versteckt</span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                {Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal} • {getTrainerName(ex)}
                              </p>
                              {isSelected && (
                                <span className="inline-block mt-1 text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">Ausgewählt</span>
                              )}
                            </div>
                          </div>
                        )})}
                      </div>
                    </ScrollArea>
                    <DialogFooter className="pt-4 border-t">
                      <Button onClick={() => setIsExerciseModalOpen(false)}>Fertig</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                </div>
              </div>

              {selectedExerciseIds.length === 0 ? (
                <div className="text-center p-8 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-500">
                  Noch keine Übungen hinzugefügt.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedExerciseIds.map((item, index) => {
                    if (Array.isArray(item)) {
                      return (
                        <div 
                          key={`split-${index}`} 
                          className={`flex flex-col p-3 border rounded-lg bg-slate-50 shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-emerald-500' : 'border-slate-200'}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={(e) => handleDrop(e, index)}
                        >
                          <div className="flex items-center justify-between mb-3 cursor-move">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-sm font-bold text-emerald-700 shrink-0">
                                {index + 1}
                              </div>
                              <div className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                <Users className="w-4 h-4" /> Gruppen-Split
                              </div>
                            </div>
                            <Button variant="ghost" size="icon" className="text-slate-400 hover:text-red-500" onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}>
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                          <div className="flex flex-col md:flex-row gap-3 pl-11">
                            {item.map((splitId, splitIdx) => {
                              if (typeof splitId === 'string' && splitId.startsWith('text:')) {
                                const customText = splitId.substring(5);
                                return (
                                  <div key={splitIdx} className="flex-1 border border-blue-200 bg-blue-50/30 rounded-md p-2 flex flex-col gap-2">
                                    <div className="text-xs font-medium text-blue-500 uppercase tracking-wider">Gruppe {splitIdx + 1} (Freitext)</div>
                                    <div className="flex items-start gap-2">
                                      <div className="w-10 h-10 rounded bg-blue-100 flex items-center justify-center shrink-0">
                                        <FileText className="w-5 h-5 text-blue-500" />
                                      </div>
                                      <div className="flex-1">
                                        <Input 
                                          value={customText} 
                                          onChange={(e) => {
                                            setSelectedExerciseIds(prev => {
                                              const newIds = [...prev];
                                              const split = [...(newIds[index] as string[])];
                                              split[splitIdx] = `text:${e.target.value}`;
                                              newIds[index] = split;
                                              return newIds;
                                            });
                                          }}
                                          className="h-7 text-xs bg-white border-blue-100"
                                        />
                                      </div>
                                      <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-red-500" onClick={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  </div>
                                );
                              }
                              const ex = exercises.find(e => e.id === splitId);
                              return (
                                <div key={splitIdx} className="flex-1 border border-slate-200 bg-white rounded-md p-2 flex flex-col gap-2">
                                  <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gruppe {splitIdx + 1}</div>
                                  {ex ? (
                                    <div className="flex items-start gap-2">
                                      <div className="w-10 h-10 rounded bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                        <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="max-w-full max-h-full object-contain" />
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="font-semibold text-xs text-slate-900 line-clamp-1">{ex.name}</h4>
                                        <p className="text-[10px] text-slate-500 line-clamp-1">{ex.goal}</p>
                                      </div>
                                      <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-red-500" onClick={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      className="w-full h-10 text-xs border-dashed"
                                      onClick={() => {
                                        setSplitTarget({ index, splitIdx });
                                        setIsExerciseModalOpen(true);
                                      }}
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> Übung wählen
                                    </Button>
                                  )}
                                  {ex && (
                                    <div className="flex flex-col gap-1 mt-1">
                                      <Input 
                                        placeholder="Notizen..." 
                                        value={exerciseNotes[ex.id] || ""}
                                        onChange={(e) => setExerciseNotes(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                        className="h-7 text-xs bg-slate-50"
                                      />
                                      <Input 
                                        type="number"
                                        min="1"
                                        placeholder="Dauer (Min.)" 
                                        value={exerciseDurations[ex.id] || ""}
                                        onChange={(e) => setExerciseDurations(prev => ({ ...prev, [ex.id]: e.target.value ? Number(e.target.value) : 0 }))}
                                        className="h-7 text-xs bg-slate-50"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    const id = item as string;
                    if (id && id.startsWith('text:')) {
                      const customText = id.substring(5);
                      return (
                        <div 
                          key={`custom-${index}`} 
                          className={`flex flex-col p-3 border rounded-lg bg-blue-50 shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-blue-500' : 'border-blue-200 hover:border-blue-300'}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={(e) => handleDrop(e, index)}
                        >
                          <div className="flex items-center justify-between cursor-move">
                            <div className="flex items-center gap-4 flex-1">
                              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-500 shrink-0">
                                {index + 1}
                              </div>
                              <div className="w-12 h-12 rounded bg-white border border-blue-100 flex items-center justify-center shrink-0">
                                <FileText className="w-6 h-6 text-blue-400" />
                              </div>
                              <div className="flex-1">
                                <Label className="text-[10px] text-blue-600 font-bold uppercase mb-1 block">Freitext Übung</Label>
                                <Input 
                                  value={customText} 
                                  onChange={(e) => {
                                    setSelectedExerciseIds(prev => {
                                      const newIds = [...prev];
                                      newIds[index] = `text:${e.target.value}`;
                                      return newIds;
                                    });
                                  }}
                                  className="h-9 font-semibold text-slate-900 bg-white border-blue-100"
                                  placeholder="z.B. 6vs6 freies Spiel zum Abschluss..."
                                />
                              </div>
                            </div>
                            <Button variant="ghost" size="icon" className="text-slate-400 hover:text-red-500" onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}>
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                          <div className="mt-3 pl-12 flex gap-2">
                             <Input 
                              placeholder="Zusätzliche Notizen zum Freitext..." 
                              value={exerciseNotes[id] || ""}
                              onChange={(e) => setExerciseNotes(prev => ({ ...prev, [id]: e.target.value }))}
                              className="h-8 text-sm bg-white/50 flex-1 border-blue-100"
                            />
                            <div className="w-32 shrink-0">
                              <Input 
                                type="number"
                                min="1"
                                placeholder="Dauer (Min.)" 
                                value={exerciseDurations[id] || ""}
                                onChange={(e) => setExerciseDurations(prev => ({ ...prev, [id]: e.target.value ? Number(e.target.value) : 0 }))}
                                className="h-8 text-sm bg-white/50 border-blue-100"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const ex = exercises.find(e => e.id === id);
                    if (!ex) return null;
                    return (
                      <div 
                        key={`${id}-${index}`} 
                        className={`flex flex-col p-3 border rounded-lg bg-white shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-emerald-500' : 'border-slate-200 hover:border-emerald-200'}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDrop={(e) => handleDrop(e, index)}
                      >
                        <div className="flex items-center justify-between cursor-move">
                          <div className="flex items-center gap-4">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-500 shrink-0">
                              {index + 1}
                            </div>
                            <div className="w-12 h-12 rounded bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                              <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="max-w-full max-h-full object-contain" />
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
                        <div className="mt-3 pl-12 flex gap-2">
                          <Input 
                            placeholder="Notizen für diese Übung (z.B. Anpassungen, Spieleranzahl...)" 
                            value={exerciseNotes[id] || ""}
                            onChange={(e) => setExerciseNotes(prev => ({ ...prev, [id]: e.target.value }))}
                            className="h-8 text-sm bg-slate-50 flex-1"
                          />
                          <div className="w-32 shrink-0">
                            <Input 
                              type="number"
                              min="1"
                              placeholder="Dauer (Min.)" 
                              value={exerciseDurations[id] || ""}
                              onChange={(e) => setExerciseDurations(prev => ({ ...prev, [id]: e.target.value ? Number(e.target.value) : 0 }))}
                              className="h-8 text-sm bg-slate-50"
                            />
                          </div>
                        </div>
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
                      <div className="flex items-center gap-3 mt-1">
                        <CardDescription className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(session.date).toLocaleDateString('de-DE', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}
                        </CardDescription>
                        {(() => {
                          const totalDuration = Object.values(session.exerciseDurations || {}).reduce((a, b) => Number(a || 0) + Number(b || 0), 0);
                          return (totalDuration as number) > 0 ? (
                            <CardDescription className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {totalDuration} Min.
                            </CardDescription>
                          ) : null;
                        })()}
                      </div>
                    </div>
                    <div className="flex gap-1 -mt-1 -mr-2" onClick={e => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" onClick={() => {
                        const url = `${window.location.origin}?sharedSessionId=${session.id}`;
                        navigator.clipboard.writeText(url);
                        setPopupConfig({
                          isOpen: true,
                          title: "Link kopiert!",
                          message: "Der Link zur Trainingseinheit wurde in die Zwischenablage kopiert.",
                          type: 'success'
                        });
                      }}>
                        <Share2 className="w-4 h-4" />
                      </Button>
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
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Übungen ({(session.exerciseIds || []).length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(session.exerciseIds || []).slice(0, 5).map((item, idx) => {
                        if (!item) return null;
                        if (Array.isArray(item)) {
                          return (
                            <div key={idx} className="w-8 h-8 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600" title="Gruppen-Split">
                              <Users className="w-4 h-4" />
                            </div>
                          );
                        }
                        const id = item as string;
                        if (typeof id !== 'string') return null;
                        const ex = exercises.find(e => e.id === id);
                        return ex ? (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center" title={ex.name}>
                            <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                          </div>
                        ) : (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-400">?</div>
                        );
                      })}
                      {(session.exerciseIds || []).length > 5 && (
                        <div className="w-8 h-8 rounded bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-medium text-slate-500">
                          +{(session.exerciseIds || []).length - 5}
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
                      if (currentExerciseIndex < (selectedSession.exerciseIds?.length || 0) - 1) {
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
                      {currentExerciseIndex + 1} / {selectedSession.exerciseIds?.length || 0}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentExerciseIndex(prev => Math.min((selectedSession.exerciseIds?.length || 1) - 1, prev + 1))}
                      disabled={currentExerciseIndex === (selectedSession.exerciseIds?.length || 1) - 1}
                    >
                      Weiter
                    </Button>
                  </div>

                  {selectedSession.notes && (
                    <div className="mb-6 bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm">
                      <h3 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                        <FileText className="w-4 h-4" /> Generelle Notizen zur Einheit
                      </h3>
                      <p className="text-blue-800 whitespace-pre-wrap text-sm leading-relaxed">{selectedSession.notes}</p>
                    </div>
                  )}

                  {((selectedSession.exerciseIds || []).length) > 0 ? (
                    (() => {
                      const item = (selectedSession.exerciseIds || [])[currentExerciseIndex];
                      
                      if (!item) {
                        return <div className="text-center text-slate-500 py-8">Übung nicht gefunden.</div>;
                      }

                      if (Array.isArray(item)) {
                        return (
                          <div className="w-full mx-auto space-y-6">
                            <div className="flex items-center justify-between border-b pb-2">
                              <h2 className="text-2xl font-bold text-emerald-900 flex items-center gap-2">
                                <Users className="w-6 h-6" /> {currentExerciseIndex + 1}. Gruppen-Split
                              </h2>
                            </div>
                            <div className="flex flex-col md:flex-row gap-6">
                              {item.map((splitId, splitIdx) => {
                                if (typeof splitId !== 'string') return null;
                                const specificNote = selectedSession.exerciseNotes?.[splitId];
                                if (splitId.startsWith('text:')) {
                                  const customText = splitId.substring(5);
                                  return (
                                    <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-blue-200 rounded-xl p-4 bg-blue-50/10">
                                      <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Gruppe {splitIdx + 1} (Freitext)</div>
                                      {specificNote && (
                                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 shadow-sm">
                                          <h3 className="font-bold text-blue-900 mb-1 flex items-center gap-2 text-xs">
                                            <FileText className="w-3 h-3" /> Notizen
                                          </h3>
                                          <p className="text-blue-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                                        </div>
                                      )}
                                      <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-bold text-slate-900">{customText}</h3>
                                        <span className="px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-xs font-medium">Freitext</span>
                                      </div>
                                      <div className="grid grid-cols-2 gap-4 text-sm font-mono mt-auto">
                                        {selectedSession.exerciseDurations?.[splitId] ? (
                                          <div>
                                            <span className="text-slate-500 block text-xs font-semibold uppercase">Dauer</span>
                                            <span className="font-medium">{selectedSession.exerciseDurations[splitId]} Min.</span>
                                          </div>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                }
                                const ex = exercises.find(e => e.id === splitId);
                                if (!ex) return (
                                  <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-400 italic border rounded-xl border-dashed">
                                    Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                                  </div>
                                );
                                return (
                                  <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-slate-200 rounded-xl p-4 bg-white">
                                    <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Gruppe {splitIdx + 1}</div>
                                    {specificNote && (
                                      <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100 shadow-sm">
                                        <h3 className="font-bold text-emerald-900 mb-1 flex items-center gap-2 text-xs">
                                          <FileText className="w-3 h-3" /> Notizen
                                        </h3>
                                        <p className="text-emerald-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                                      </div>
                                    )}
                                    <div className="flex items-center justify-between">
                                      <h3 className="text-lg font-bold text-slate-900">{ex.name}</h3>
                                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">{ex.phase}</span>
                                    </div>
                                    {ex.frames && ex.frames.length > 0 ? (
                                      <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
                                        {ex.frames.map((frame, fIdx) => (
                                          <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                                            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                                              <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                                              <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[150px] object-contain" />
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : ex.image ? (
                                      <div className="flex justify-center">
                                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                                          <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[150px] object-contain" />
                                        </div>
                                      </div>
                                    ) : null}
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                      {ex.players && (
                                        <div>
                                          <span className="text-slate-500 block text-xs font-semibold uppercase">Spieler</span>
                                          <span className="font-medium">{ex.players}</span>
                                        </div>
                                      )}
                                      {ex.type && (
                                        <div>
                                          <span className="text-slate-500 block text-xs font-semibold uppercase">Typ</span>
                                          <span className="font-medium">{ex.type}</span>
                                        </div>
                                      )}
                                    </div>
                                    {ex.procedure && (
                                      <div>
                                        <span className="text-slate-500 block text-xs font-semibold uppercase mb-1">Ablauf</span>
                                        <p className="whitespace-pre-wrap text-slate-700 text-sm">{ex.procedure}</p>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                       const exId = item as string;
                       if (typeof exId !== 'string') return null;
                       const specificNote = selectedSession.exerciseNotes?.[exId];
                       if (exId.startsWith('text:')) {
                         const customText = exId.substring(5);
                         return (
                           <div className="w-full mx-auto space-y-6">
                             {specificNote && (
                               <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 shadow-sm animate-in fade-in-50 duration-200">
                                 <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                                   <FileText className="w-4 h-4 text-indigo-500" /> Notizen für diese Übung
                                 </h3>
                                 <p className="text-slate-700 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
                               </div>
                             )}
                             <div className="flex items-center justify-between">
                               <h2 className="text-2xl font-bold text-slate-900">{currentExerciseIndex + 1}. {customText}</h2>
                               <span className="px-3 py-1 bg-blue-100 text-blue-600 rounded-full text-sm font-medium">Freitext-Übung</span>
                             </div>
                             <div className="space-y-8">
                               <div className="flex flex-col lg:flex-row gap-8 items-start w-full">
                                 <div className="w-full">
                                   <div className="grid grid-cols-2 gap-4">
                                     <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                                       <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><FileText className="w-4 h-4 text-slate-400" /> Übungsbeschreibung (Freitext)</span>
                                       <span className="font-medium text-slate-900 text-sm whitespace-pre-wrap leading-relaxed">{customText}</span>
                                     </div>
                                     {selectedSession.exerciseDurations?.[exId] ? (
                                       <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                         <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-400" /> Dauer</span>
                                         <span className="font-medium text-slate-900">{selectedSession.exerciseDurations[exId]} Min.</span>
                                       </div>
                                     ) : null}
                                   </div>
                                 </div>
                               </div>
                             </div>
                           </div>
                         );
                       }
                       const ex = exercises.find(e => e.id === exId);
                       if (!ex) return <div className="text-center text-slate-500 mt-10">Übung nicht gefunden</div>;
                      return (
                        <div className="w-full mx-auto space-y-6">
                          {specificNote && (
                            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
                              <h3 className="font-bold text-emerald-900 mb-2 flex items-center gap-2">
                                <FileText className="w-4 h-4" /> Notizen für diese Übung
                              </h3>
                              <p className="text-emerald-800 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-slate-900">{currentExerciseIndex + 1}. {ex.name}</h2>
                            <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium">{ex.phase}</span>
                          </div>
                          <div className="space-y-8">
                            <div className="flex flex-col lg:flex-row gap-8 items-start">
                              {/* Left Column: Image */}
                              {ex.frames && ex.frames.length > 0 ? (
                                <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x">
                                  {ex.frames.map((frame, fIdx) => (
                                    <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                                      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                                        <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                                        <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[200px] object-contain" />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : ex.image ? (
                                <div className="lg:w-1/2 shrink-0 flex justify-center">
                                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                                    <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[200px] object-contain" />
                                  </div>
                                </div>
                              ) : null}

                              {/* Right Column: Details Grid */}
                              <div className={(ex.frames && ex.frames.length > 0) || ex.image ? "lg:w-1/2" : "w-full"}>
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
                                  {selectedSession.exerciseDurations?.[exId] ? (
                                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Clock className="w-4 h-4" /> Dauer</span>
                                      <span className="font-medium text-slate-900">{selectedSession.exerciseDurations[exId]} Min.</span>
                                    </div>
                                  ) : null}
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
