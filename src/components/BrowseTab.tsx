import React, { useState, useEffect } from "react";
import { subscribeToExercises, deleteExercise, updateExercise, subscribeToUsers } from "@/lib/db";
import { Exercise, UserProfile } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "./AuthProvider";
import { Search, Trash2, Target, Activity, Users, RefreshCcw, Lightbulb, Wrench, User, ClipboardList, Megaphone, Filter, Download, X, Star, Edit, PenTool, Shield, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface BrowseTabProps {
  onEditGraphic?: (exercise: Exercise) => void;
}

export function BrowseTab({ onEditGraphic }: BrowseTabProps = {}) {
  const { user, profile, isSuperuser, isAdmin } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [filterPhase, setFilterPhase] = useState("all");
  const [filterGoal, setFilterGoal] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterPlayers, setFilterPlayers] = useState("all");
  const [filterPrinciple, setFilterPrinciple] = useState("all");
  const [filterTrainer, setFilterTrainer] = useState("all");
  const [filterFavorite, setFilterFavorite] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('favorites');
      if (!saved) return [];
      return JSON.parse(saved);
    } catch (e) {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites(prev => {
      const newFavs = prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id];
      try {
        localStorage.setItem('favorites', JSON.stringify(newFavs));
      } catch (e) {
        // Ignore iframe storage errors
      }
      return newFavs;
    });
  };

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState(false);

  const [editId, setEditId] = useState<string | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [editError, setEditError] = useState(false);
  const [editData, setEditData] = useState<Partial<Exercise> | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [isScrolled, setIsScrolled] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 150) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const unsubscribeEx = subscribeToExercises((data) => {
      setExercises(data);
    });
    const unsubscribeUsers = subscribeToUsers(setAllUsers);
    return () => {
      unsubscribeEx();
      unsubscribeUsers();
    };
  }, []);

  const confirmDelete = async () => {
    if (deletePassword === "1912") {
      if (deleteId) {
        await deleteExercise(deleteId);
      }
      setDeleteId(null);
      setDeletePassword("");
      setDeleteError(false);
    } else {
      setDeleteError(true);
    }
  };

  const handleEditClick = (ex: Exercise) => {
    setEditId(ex.id);
    setEditData(ex);
    setEditPassword("");
    setEditError(false);
  };

  const confirmEditPassword = () => {
    if (editPassword === "1912") {
      setIsEditModalOpen(true);
      setEditError(false);
    } else {
      setEditError(true);
    }
  };

  const saveEdit = async () => {
    if (editId && editData) {
      const { id, createdAt, ...updateData } = editData as Exercise;
      await updateExercise(editId, updateData);
      setIsEditModalOpen(false);
      setEditId(null);
      setEditData(null);
    }
  };

  const [exportingId, setExportingId] = useState<string | null>(null);

  const downloadPDF = (ex: Exercise) => {
    const doc = new jsPDF();
    
    doc.setFontSize(20);
    doc.text(ex.name || 'Ohne Titel', 20, 20);
    
    doc.setFontSize(12);
    let yPos = 30;
    
    if (ex.phase) { doc.text(`Phase: ${ex.phase}`, 20, yPos); yPos += 10; }
    if (ex.goal) { doc.text(`Ziel: ${ex.goal}`, 20, yPos); yPos += 10; }
    if (ex.type) { doc.text(`Typ: ${ex.type}`, 20, yPos); yPos += 10; }
    if (ex.players) { doc.text(`Spieler: ${ex.players}`, 20, yPos); yPos += 10; }
    if (ex.principle) { doc.text(`Prinzip: ${ex.principle}`, 20, yPos); yPos += 10; }
    
    if (ex.frames && ex.frames.length > 0) {
      ex.frames.forEach((frame, idx) => {
        if (yPos > 200) {
          doc.addPage();
          yPos = 20;
        }
        try {
          doc.text(`Bild ${idx + 1}`, 20, yPos);
          yPos += 5;
          doc.addImage(frame.image, 'PNG', 20, yPos, 170, 100);
          yPos += 110;
        } catch (e) {
          console.error(`Fehler beim Einfügen von Bild ${idx + 1} in PDF`, e);
        }
      });
    } else if (ex.image) {
      try {
        doc.addImage(ex.image, 'PNG', 20, yPos, 170, 100);
        yPos += 110;
      } catch (e) {
        console.error("Fehler beim Einfügen des Bildes in PDF", e);
      }
    }
    
    const addSection = (title: string, content: string) => {
      if (!content) return;
      if (yPos > 250) { doc.addPage(); yPos = 20; }
      doc.setFontSize(14);
      doc.text(title, 20, yPos);
      yPos += 10;
      doc.setFontSize(12);
      const splitText = doc.splitTextToSize(content, 170);
      doc.text(splitText, 20, yPos);
      yPos += (splitText.length * 7) + 10;
    };
    
    addSection('Ablauf', ex.procedure || '');
    addSection('Variationen', ex.variations || '');
    addSection('Coachingpunkte', ex.coaching || '');
    
    doc.save(`${ex.name ? ex.name.replace(/\s+/g, '_') : 'Uebung'}.pdf`);
  };

  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase?.trim()).filter(Boolean)));
  const uniqueGoals = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])).map(g => g?.trim()).filter(Boolean)));
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type?.trim()).filter(Boolean)));
  const uniquePlayers = Array.from(new Set(exercises.map(e => e.players?.trim()).filter(Boolean)));
  const uniquePrinciples = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])).map(p => p?.trim()).filter(Boolean)));
  const uniqueTrainers = Array.from(new Set(exercises.map(ex => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : ex.trainer;
  }).filter(Boolean)));

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

  const filteredExercises = exercises.filter(ex => {
    // Role-based visibility logic
    const isCreator = ex.createdBy === user?.uid;
    const isAssignedTrainer = ex.trainerId === user?.uid;
    const isVisibleViaPermissions = profile?.visibleTrainers?.includes(ex.createdBy || "");
    const canSeeAll = profile?.canSeeAllExercises;
    
    const canSee = isSuperuser || isAdmin || canSeeAll || isCreator || isAssignedTrainer || isVisibleViaPermissions;
    
    if (!canSee) return false;

    // Filter out hidden exercises unless superuser
    if (ex.isHidden && !isSuperuser) return false;

    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = (
      (ex.name || "").toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.goal) ? ex.goal.join(" ") : (ex.goal || "")).toLowerCase().includes(searchLower) ||
      (ex.phase || "").toLowerCase().includes(searchLower) ||
      (ex.type || "").toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.principle) ? ex.principle.join(" ") : (ex.principle || "")).toLowerCase().includes(searchLower) ||
      (ex.trainer && ex.trainer.toLowerCase().includes(searchLower))
    );

    const matchesPhase = filterPhase === "all" || ex.phase?.trim() === filterPhase;
    const matchesGoal = filterGoal === "all" || (Array.isArray(ex.goal) ? ex.goal.includes(filterGoal) : ex.goal?.trim() === filterGoal);
    const matchesType = filterType === "all" || ex.type?.trim() === filterType;
    const matchesPlayers = filterPlayers === "all" || ex.players?.trim() === filterPlayers;
    const matchesPrinciple = filterPrinciple === "all" || (Array.isArray(ex.principle) ? ex.principle.includes(filterPrinciple) : ex.principle?.trim() === filterPrinciple);
    const matchesTrainer = filterTrainer === "all" || getTrainerName(ex) === filterTrainer;
    const matchesFavorite = !filterFavorite || favorites.includes(ex.id!);

    return matchesSearch && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple && matchesTrainer && matchesFavorite;
  });

  const hasActiveFilters = filterPhase !== "all" || filterGoal !== "all" || filterType !== "all" || filterPlayers !== "all" || filterPrinciple !== "all" || filterTrainer !== "all" || filterFavorite || searchTerm !== "";

  const clearFilters = () => {
    setSearchTerm("");
    setFilterPhase("all");
    setFilterGoal("all");
    setFilterType("all");
    setFilterPlayers("all");
    setFilterPrinciple("all");
    setFilterTrainer("all");
    setFilterFavorite(false);
  };

  return (
    <div className="space-y-8">
      {/* Floating Search Button */}
      {isScrolled && !isSearchOpen && (
        <Button
          className="fixed bottom-6 right-6 rounded-full w-14 h-14 shadow-xl bg-emerald-600 hover:bg-emerald-700 text-white z-50 flex items-center justify-center transition-all hover:scale-105"
          onClick={() => setIsSearchOpen(true)}
        >
          <Search className="w-6 h-6" />
        </Button>
      )}

      {/* Fixed Search Bar */}
      {isScrolled && isSearchOpen && (
        <div className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-sm p-4 shadow-md z-50 flex gap-4 items-center animate-in slide-in-from-top-2">
          <div className="relative flex-1 max-w-3xl mx-auto flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input 
                placeholder="Suchen nach Name, Ziel, Phase, Trainer..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-11 h-12 bg-slate-50 border-slate-200 focus-visible:ring-emerald-500 rounded-xl text-base w-full shadow-sm"
                autoFocus
              />
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className="shrink-0 rounded-full bg-slate-100 hover:bg-slate-200"
              onClick={() => setIsSearchOpen(false)}
            >
              <X className="w-5 h-5 text-slate-500" />
            </Button>
          </div>
        </div>
      )}

      {/* Search & Filter Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-100 p-2.5 rounded-xl text-emerald-600">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Übungen durchsuchen</h2>
              <p className="text-sm text-slate-500 font-medium">{filteredExercises.length} {filteredExercises.length === 1 ? 'Übung' : 'Übungen'} gefunden</p>
            </div>
          </div>
          
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-slate-500 hover:text-slate-900 hover:bg-slate-100 h-9 rounded-lg">
              <X className="w-4 h-4 mr-2" />
              Filter zurücksetzen
            </Button>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input 
              placeholder="Suchen nach Name, Ziel, Phase, Trainer..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-12 h-14 text-base bg-slate-50 border-slate-200 focus-visible:ring-emerald-500 focus-visible:bg-white rounded-xl shadow-sm transition-colors"
            />
          </div>
          <Button 
            variant={filterFavorite ? "default" : "outline"} 
            onClick={() => setFilterFavorite(!filterFavorite)}
            className={`h-14 px-6 rounded-xl gap-2 shadow-sm transition-all ${filterFavorite ? 'bg-yellow-500 hover:bg-yellow-600 text-white border-transparent' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
          >
            <Star className={`w-5 h-5 ${filterFavorite ? 'fill-white' : ''}`} />
            Favoriten
          </Button>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Trainingsphase</label>
            <Select value={filterPhase} onValueChange={setFilterPhase}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Phasen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Phasen</SelectItem>
                {uniquePhases.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Trainingsziel</label>
            <Select value={filterGoal} onValueChange={setFilterGoal}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Ziele" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Ziele</SelectItem>
                {uniqueGoals.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Trainingstyp</label>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Typen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Typen</SelectItem>
                {uniqueTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Spieleranzahl</label>
            <Select value={filterPlayers} onValueChange={setFilterPlayers}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Spieler" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Spieler</SelectItem>
                {uniquePlayers.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Prinzip</label>
            <Select value={filterPrinciple} onValueChange={setFilterPrinciple}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Prinzipien" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Prinzipien</SelectItem>
                {uniquePrinciples.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Trainer</label>
            <Select value={filterTrainer} onValueChange={setFilterTrainer}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Trainer" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Trainer</SelectItem>
                {uniqueTrainers.map(t => <SelectItem key={t as string} value={t as string}>{t as string}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

        </div>
      </div>

      {exercises.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-slate-200 border-dashed">
          <p className="text-slate-500">Noch keine Übungen vorhanden. Lade deine erste Skizze hoch!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredExercises.map(ex => (
            <div key={ex.id} className="relative group h-full">
              <Dialog>
                <Card className="overflow-hidden flex flex-col relative hover:shadow-md transition-shadow h-full">
                  <DialogTrigger render={<button className="absolute inset-0 z-10 cursor-pointer w-full h-full opacity-0" aria-label={`View details for ${ex.name}`} />} />
                  <div className="h-48 bg-slate-100 relative border-b border-slate-100">
                    <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="w-full h-full object-cover" />
                  </div>
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <CardTitle className="line-clamp-1">{ex.name}</CardTitle>
                          {isSuperuser && ex.isHidden && (
                            <Badge variant="warning" className="bg-amber-100 text-amber-700 border-amber-200 h-5 px-1.5 text-[10px] uppercase">
                              Versteckt
                            </Badge>
                          )}
                        </div>
                        {ex.trainer && <p className="text-xs text-slate-500 flex items-center gap-1 mt-1"><User className="w-3 h-3"/> von {getTrainerName(ex)}</p>}
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className={`h-8 w-8 shrink-0 rounded-full transition-colors relative z-20 ${favorites.includes(ex.id!) ? 'text-yellow-500 hover:text-yellow-600 hover:bg-yellow-50' : 'text-slate-300 hover:text-yellow-500 hover:bg-slate-100'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(ex.id!);
                        }}
                      >
                        <Star className={`w-5 h-5 ${favorites.includes(ex.id!) ? 'fill-current' : ''}`} />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-4 flex-1">
                    <div className="flex flex-wrap gap-2">
                      {ex.goal && (Array.isArray(ex.goal) ? ex.goal : [ex.goal]).map((g, i) => (
                        <Badge key={i} variant="secondary" className="flex items-center gap-1"><Target className="w-3 h-3"/> {g}</Badge>
                      ))}
                      {ex.type && <Badge variant="outline" className="flex items-center gap-1"><Activity className="w-3 h-3"/> {ex.type}</Badge>}
                      {ex.players && <Badge variant="outline" className="flex items-center gap-1"><Users className="w-3 h-3"/> {ex.players} Spieler</Badge>}
                    </div>
                  </CardContent>
                </Card>
                <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden">
                  <div className="flex-1 overflow-y-auto">
                    <div id={`pdf-content-${ex.id}`} className="flex flex-col bg-white text-slate-900 p-6">
                      <DialogHeader className="pb-4 shrink-0 border-b border-slate-100 mb-6">
                        <DialogTitle className="text-2xl text-slate-900">{ex.name}</DialogTitle>
                        {ex.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {getTrainerName(ex)}</p>}
                      </DialogHeader>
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
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Target className="w-4 h-4" /> Trainingsziel</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(Array.isArray(ex.goal) ? ex.goal : [ex.goal]).map((g, i) => (
                                      <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm">{g}</span>
                                    ))}
                                  </div>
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
                                  <div className="flex flex-wrap gap-1.5">
                                    {(Array.isArray(ex.principle) ? ex.principle : [ex.principle]).map((p, i) => (
                                      <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm">{p}</span>
                                    ))}
                                  </div>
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
                  </div>
                  <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end">
                    <Button onClick={() => downloadPDF(ex)} variant="outline" className="flex items-center gap-2" disabled={exportingId === ex.id}>
                      {exportingId === ex.id ? (
                        <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Als PDF herunterladen
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-20 flex gap-2">
                {isSuperuser && (
                  <Button 
                    variant="secondary" 
                    size="icon" 
                    className={`shadow-sm ${ex.isHidden ? 'bg-amber-100 text-amber-600 hover:bg-amber-200' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      updateExercise(ex.id!, { isHidden: !ex.isHidden });
                    }}
                    title={ex.isHidden ? "Übung einblenden" : "Übung verstecken"}
                  >
                    {ex.isHidden ? <Eye size={16} /> : <EyeOff size={16} />}
                  </Button>
                )}
                <Button 
                  variant="secondary" 
                  size="icon" 
                  className="shadow-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    handleEditClick(ex);
                  }}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button 
                  variant="destructive" 
                  size="icon" 
                  className="shadow-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setDeleteId(ex.id);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Übung löschen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-600">Bitte gib das Passwort ein, um diese Übung endgültig zu löschen.</p>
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

      {/* Edit Password Dialog */}
      <Dialog open={!!editId && !isEditModalOpen} onOpenChange={(open) => !open && setEditId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Passwort erforderlich</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-500">Bitte gib das Passwort ein, um diese Übung zu bearbeiten.</p>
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
            <Button variant="outline" onClick={() => setEditId(null)}>Abbrechen</Button>
            <Button onClick={confirmEditPassword}>Weiter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Exercise Dialog */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => !open && setIsEditModalOpen(false)}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Übung bearbeiten</DialogTitle>
          </DialogHeader>
          {editData && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>Name der Übung</Label>
                <Input value={editData.name || ""} onChange={(e) => setEditData({...editData, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Trainer</Label>
                <Input value={editData.trainer || ""} onChange={(e) => setEditData({...editData, trainer: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Trainingsziel</Label>
                <Input value={editData.goal || ""} onChange={(e) => setEditData({...editData, goal: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Trainingstyp</Label>
                <Input value={editData.type || ""} onChange={(e) => setEditData({...editData, type: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Spieleranzahl</Label>
                <Input value={editData.players || ""} onChange={(e) => setEditData({...editData, players: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Trainingsphase</Label>
                <Input value={editData.phase || ""} onChange={(e) => setEditData({...editData, phase: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Prinzip</Label>
                <Input value={editData.principle || ""} onChange={(e) => setEditData({...editData, principle: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Methoden</Label>
                <Input value={editData.methods || ""} onChange={(e) => setEditData({...editData, methods: e.target.value})} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Ablauf</Label>
                <Textarea rows={5} value={editData.procedure || ""} onChange={(e) => setEditData({...editData, procedure: e.target.value})} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Coaching-Punkte</Label>
                <Textarea rows={5} value={editData.coaching || ""} onChange={(e) => setEditData({...editData, coaching: e.target.value})} />
              </div>
            </div>
          )}
          <DialogFooter className="flex justify-between w-full sm:justify-between">
            <div className="flex gap-2">
              {onEditGraphic && editData?.canvasState && (
                <Button variant="outline" className="gap-2" onClick={() => {
                  setIsEditModalOpen(false);
                  onEditGraphic(editData as Exercise);
                }}>
                  <PenTool size={16} /> Grafik bearbeiten
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>Abbrechen</Button>
              <Button onClick={saveEdit}>Speichern</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailItem({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="space-y-1.5 p-3 rounded-md shadow-sm border bg-white border-slate-200">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}
        <p className="text-xs font-semibold uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}
