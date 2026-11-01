import React, { useState, useEffect } from "react";
import { subscribeToExercises, deleteExercise, updateExercise, subscribeToUsers } from "@/lib/db";
import { Exercise, UserProfile } from "@/types";
import { getExerciseShareLink, generateExerciseHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "./AuthProvider";
import { Search, Trash2, Target, Activity, Users, RefreshCcw, Lightbulb, Wrench, User, ClipboardList, Megaphone, Filter, Printer, X, Star, Edit, PenTool, Shield, Eye, EyeOff, Share2, Check, Copy, UploadCloud, Pencil, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ExerciseRatings } from "./ExerciseRatings";
import { parseGamePhase, GAME_PHASES_DATA, matchesExerciseGamePhase, getGamePhaseFilterLabel } from "../lib/gamePhases";
import { GamePhaseSelect, resolvePhaseInfo } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { matchesExercisePrinciple, getPrincipleGroup } from "../lib/principles";
import { UploadTab } from "./UploadTab";
interface BrowseTabProps {
  onEditGraphic?: (exercise: Exercise) => void;
  onCopyGraphic?: (exercise: Exercise) => void;
  onNavigateToDesigner?: () => void;
}

export function BrowseTab({ onEditGraphic, onCopyGraphic, onNavigateToDesigner }: BrowseTabProps = {}) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  
  const [filterGamePhases, setFilterGamePhases] = useState<string[]>([]);
  const [filterPhase, setFilterPhase] = useState("all");
  const [filterGoal, setFilterGoal] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterPlayers, setFilterPlayers] = useState("all");
  const [filterPrinciples, setFilterPrinciples] = useState<string[]>([]);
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
  const [deleteErrorMsg, setDeleteErrorMsg] = useState("");

  const [editId, setEditId] = useState<string | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [editError, setEditError] = useState(false);
  const [editData, setEditData] = useState<Partial<Exercise> | null>(null);

  const [isScrolled, setIsScrolled] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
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
    if (!deleteId) return;
    const ex = exercises.find(e => e.id === deleteId);
    const canDelete = isSuperuser || (user?.uid && (ex?.createdBy === user.uid || ex?.trainerId === user.uid));
    
    if (!canDelete) {
      setDeleteError(true);
      setDeleteErrorMsg("Nur der Ersteller dieser Übung und der Superuser dürfen sie löschen.");
      return;
    }

    try {
      await deleteExercise(deleteId);
      setDeleteId(null);
      setDeletePassword("");
      setDeleteError(false);
      setDeleteErrorMsg("");
    } catch (error: any) {
      console.error("Error deleting:", error);
      setDeleteError(true);
      setDeleteErrorMsg("Fehler beim Löschen der Übung.");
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
      setEditError(false);
      const ex = editData;
      setEditId(null);
      setEditData(null);
      setEditPassword("");
      if (onEditGraphic && ex) {
        onEditGraphic(ex as Exercise);
      }
    } else {
      setEditError(true);
    }
  };

  const [exportingId, setExportingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleShare = (ex: Exercise) => {
    try {
      if (!ex.id) return;
      const url = getExerciseShareLink(ex);
      navigator.clipboard.writeText(url);
      setCopiedId(ex.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (e) {
      console.error("Failed to copy link:", e);
    }
  };

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

  const visibleExercises = exercises.filter(ex => {
    // Role-based visibility logic
    const isCreator = ex.createdBy === user?.uid;
    const isAssignedTrainer = ex.trainerId === user?.uid;
    const isVisibleViaPermissions = profile?.visibleTrainers?.includes(ex.createdBy || "") ||
      profile?.visibleExerciseCreators?.includes(ex.createdBy || "");
    const canSeeAll = isSuperuser || (
      profile?.canSeeAllExercises !== undefined
        ? profile.canSeeAllExercises
        : (profile?.role === 'admin' || profile?.role === 'vereinsadmin' || profile?.role === 'cheftrainer' || profile?.role === 'standard_abo')
    );
    
    const canSee = canSeeAll || isCreator || isAssignedTrainer || isVisibleViaPermissions;
    
    if (!canSee) return false;

    // Filter out hidden exercises unless superuser
    if (ex.isHidden && !isSuperuser) return false;

    return true;
  });

  const uniquePhases = Array.from(new Set(visibleExercises.map(e => e.phase?.trim()).filter(Boolean)));
  const uniqueGoals = Array.from(new Set(visibleExercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])).map(g => g?.trim()).filter(Boolean)));
  const uniqueTypes = Array.from(new Set(visibleExercises.map(e => e.type?.trim()).filter(Boolean)));
  const uniquePlayers = Array.from(new Set(visibleExercises.map(e => e.players?.trim()).filter(Boolean)));
  const uniquePrinciples = Array.from(new Set(visibleExercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])).map(p => p?.trim()).filter(Boolean)));
  const uniqueTrainers = Array.from(new Set(visibleExercises.map(ex => getTrainerName(ex)).filter(Boolean)));

  const filteredExercises = visibleExercises.filter(ex => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = (
      (ex.name || "").toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.goal) ? ex.goal.join(" ") : (ex.goal || "")).toLowerCase().includes(searchLower) ||
      (ex.phase || "").toLowerCase().includes(searchLower) ||
      (ex.gamePhase || "").toLowerCase().includes(searchLower) ||
      (ex.type || "").toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.principle) ? ex.principle.join(" ") : (ex.principle || "")).toLowerCase().includes(searchLower) ||
      (ex.trainer && ex.trainer.toLowerCase().includes(searchLower))
    );

    const matchesGamePhase = matchesExerciseGamePhase(ex, filterGamePhases);
    const matchesPhase = filterPhase === "all" || ex.phase?.trim() === filterPhase;
    const matchesGoal = filterGoal === "all" || (Array.isArray(ex.goal) ? ex.goal.includes(filterGoal) : ex.goal?.trim() === filterGoal);
    const matchesType = filterType === "all" || ex.type?.trim() === filterType;
    const matchesPlayers = filterPlayers === "all" || ex.players?.trim() === filterPlayers;
    const matchesPrinciple = matchesExercisePrinciple(ex.principle, filterPrinciples);
    const matchesTrainer = filterTrainer === "all" || getTrainerName(ex) === filterTrainer;
    const matchesFavorite = !filterFavorite || favorites.includes(ex.id!);

    return matchesSearch && matchesGamePhase && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple && matchesTrainer && matchesFavorite;
  });

  const hasActiveFilters = filterGamePhases.length > 0 || filterPhase !== "all" || filterGoal !== "all" || filterType !== "all" || filterPlayers !== "all" || filterPrinciples.length > 0 || filterTrainer !== "all" || filterFavorite || searchTerm !== "";

  const clearFilters = () => {
    setSearchTerm("");
    setFilterGamePhases([]);
    setFilterPhase("all");
    setFilterGoal("all");
    setFilterType("all");
    setFilterPlayers("all");
    setFilterPrinciples([]);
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
          
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsUploadModalOpen(true)}
              size="sm"
              variant="outline"
              className="border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl gap-2 font-semibold shadow-2xs transition-all cursor-pointer h-9 px-3.5"
            >
              <UploadCloud className="w-4 h-4 text-emerald-600" />
              <span>Übung hochladen</span>
            </Button>
            {onNavigateToDesigner && (
              <Button 
                onClick={onNavigateToDesigner}
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-2 font-semibold shadow-xs transition-all cursor-pointer h-9 px-3.5"
              >
                <PenTool className="w-4 h-4" />
                <span>Neue Übung erstellen</span>
              </Button>
            )}
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-slate-500 hover:text-slate-900 hover:bg-slate-100 h-9 rounded-lg">
                <X className="w-4 h-4 mr-2" />
                Filter zurücksetzen
              </Button>
            )}
          </div>
        </div>

        {/* Upload Exercise Modal */}
        <Dialog open={isUploadModalOpen} onOpenChange={setIsUploadModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 rounded-3xl">
            <DialogHeader className="sr-only">
              <DialogTitle>Übung hochladen</DialogTitle>
            </DialogHeader>
            <UploadTab />
          </DialogContent>
        </Dialog>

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
        
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 pt-2">
          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-emerald-800 uppercase tracking-wider ml-1 flex items-center gap-1">
                <span>⚽</span> Spielphase(n)
              </label>
              {filterGamePhases.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterGamePhases([])}
                  className="text-[10px] text-slate-400 hover:text-red-600 font-semibold cursor-pointer"
                >
                  Alle abwählen ({filterGamePhases.length})
                </button>
              )}
            </div>
            <GamePhaseSelect
              multiple
              selectedValues={filterGamePhases}
              onValuesChange={setFilterGamePhases}
              placeholder="Alle Spielphasen (Mehrfachauswahl)"
              variant="compact"
              className="bg-slate-50 border-slate-200 min-h-[40px] rounded-lg hover:bg-slate-100 transition-colors w-full font-medium"
            />
          </div>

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

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-blue-900 uppercase tracking-wider ml-1 flex items-center gap-1">
                <span>🎯</span> Prinzip(ien)
              </label>
              {filterPrinciples.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterPrinciples([])}
                  className="text-[10px] text-slate-400 hover:text-red-600 font-semibold cursor-pointer"
                >
                  Alle abwählen ({filterPrinciples.length})
                </button>
              )}
            </div>
            <PrincipleSelect
              multiple
              selectedValues={filterPrinciples}
              onValuesChange={setFilterPrinciples}
              placeholder="Alle Prinzipien (Mehrfachauswahl)"
              variant="compact"
              className="bg-slate-50 border-slate-200 min-h-[40px] rounded-lg hover:bg-slate-100 transition-colors w-full font-medium"
            />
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

        {/* Active Game Phase Badges when game phases are selected */}
        {filterGamePhases.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100 mt-2 text-xs">
            <span className="text-slate-500 font-semibold flex items-center gap-1">
              <span>⚽</span> Aktive Spielphasen ({filterGamePhases.length}):
            </span>
            {filterGamePhases.map((phaseItem) => {
              const info = resolvePhaseInfo(phaseItem);
              const label = info?.subPhase || phaseItem.replace(/^.*:\s*/, "");
              const badgeClass = info?.config?.color?.badgePill || "bg-emerald-100 text-emerald-900 border-emerald-300";
              const icon = info?.config?.icon || "⚽";

              return (
                <span
                  key={phaseItem}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold border text-xs shadow-2xs ${badgeClass}`}
                >
                  <span className="text-[10px]">{icon}</span>
                  {info?.config && <span className="opacity-80 font-black text-[9px]">{info.config.shortLabel}:</span>}
                  <span>{label}</span>
                  <button
                    type="button"
                    onClick={() => setFilterGamePhases((prev) => prev.filter((p) => p !== phaseItem))}
                    className="ml-1 hover:opacity-75 p-0.5 cursor-pointer text-slate-500 hover:text-red-600 rounded"
                    title={`„${phaseItem}“ entfernen`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => setFilterGamePhases([])}
              className="text-slate-400 hover:text-red-600 text-xs font-medium ml-1 underline cursor-pointer"
            >
              Alle entfernen
            </button>
          </div>
        )}

        {/* Active Principle Badges when principles are selected */}
        {filterPrinciples.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100 mt-2 text-xs">
            <span className="text-slate-500 font-semibold flex items-center gap-1">
              <span>🎯</span> Aktive Prinzipien ({filterPrinciples.length}):
            </span>
            {filterPrinciples.map((principle) => {
              const grp = getPrincipleGroup(principle);
              return (
                <span
                  key={principle}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold border text-xs shadow-2xs ${
                    grp ? grp.badgeColor : "bg-blue-50 text-blue-800 border-blue-200"
                  }`}
                >
                  {grp && <span className="opacity-80 font-black text-[9px]">{grp.shortPhase}</span>}
                  <span>{principle}</span>
                  <button
                    type="button"
                    onClick={() => setFilterPrinciples((prev) => prev.filter((p) => p !== principle))}
                    className="ml-1 hover:opacity-75 p-0.5 cursor-pointer text-slate-500 hover:text-red-600 rounded"
                    title={`„${principle}“ entfernen`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => setFilterPrinciples([])}
              className="text-slate-400 hover:text-red-600 text-xs font-medium ml-1 underline cursor-pointer"
            >
              Alle entfernen
            </button>
          </div>
        )}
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
                      {ex.ratings && ex.ratings.length > 0 && (
                        <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-250 flex items-center gap-1 font-bold">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          {(ex.ratings.reduce((acc, r) => acc + r.rating, 0) / ex.ratings.length).toFixed(1)}
                        </Badge>
                      )}
                      {ex.goal && (Array.isArray(ex.goal) ? ex.goal : [ex.goal]).map((g, i) => (
                        <Badge key={i} variant="secondary" className="flex items-center gap-1"><Target className="w-3 h-3"/> {g}</Badge>
                      ))}
                      {ex.type && <Badge variant="outline" className="flex items-center gap-1"><Activity className="w-3 h-3"/> {ex.type}</Badge>}
                      {ex.players && <Badge variant="outline" className="flex items-center gap-1"><Users className="w-3 h-3"/> {ex.players} Spieler</Badge>}
                    </div>
                  </CardContent>
                </Card>
                 <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden print:max-h-none print:h-auto print:overflow-visible print:border-none print:shadow-none bg-white">
                  <div className="flex-1 overflow-y-auto print:overflow-visible print:h-auto">
                    <div className="flex flex-col bg-white text-slate-900 p-6 print:p-0">
                      {/* Print-Only Brand Header */}
                      <div className="hidden print:flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
                        <div className="flex items-center gap-2.5">
                          <img 
                            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
                            alt="CoachCanvas Logo" 
                            className="h-10 w-auto object-contain rounded-xl"
                            referrerPolicy="no-referrer"
                          />
                          <div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Digitales Trainingsarchiv</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-700">Übungsdatenblatt</p>
                          <p className="text-[10px] font-medium text-slate-400">Gedruckt am {new Date().toLocaleDateString('de-DE')}</p>
                        </div>
                      </div>

                      <DialogHeader className="pb-4 pr-8 shrink-0 border-b border-slate-100 mb-6 print:border-b-2 print:border-slate-200 print:mb-4">
                        <DialogTitle className="text-2xl text-slate-900 print:text-xl print:font-black">{ex.name}</DialogTitle>
                        {ex.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {getTrainerName(ex)}</p>}
                      </DialogHeader>

                      {isIframe && (
                        <div className="mb-6 p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-start gap-3.5 print:hidden">
                          <div className="bg-amber-100 p-2 rounded-xl text-amber-800 shrink-0 mt-0.5">
                            <Printer className="w-4 h-4" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="font-extrabold text-slate-900 text-sm leading-none flex items-center gap-1.5 label-text-color">
                              Hinweis: Drucken im Vorschaufenster eingeschränkt
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                              Da diese App im AI Studio Vorschaufenster (iframe) läuft, blockiert der Webbrowser standardmäßig den Druckbefehl.
                              Um die Übung perfekt zu drucken oder als PDF zu speichern, klicke bitte oben rechts auf den Button <strong>"In neuem Tab öffnen"</strong> ↗️. 
                              Dort kannst du anschließend ganz bequem auf "Übung drucken" klicken und das PDF erstellen!
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="space-y-8 print:space-y-6">
                        <div className="flex flex-col lg:flex-row gap-8 items-start print:flex-col print:gap-6">
                          {/* Image Section */}
                          {ex.frames && ex.frames.length > 0 ? (
                            <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full print:grid print:grid-cols-2 print:gap-3 print:w-full print:overflow-visible print:pb-0">
                              {ex.frames.map((frame, fIdx) => (
                                <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative print:w-full print:h-auto print:break-inside-avoid">
                                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative print:bg-white print:border-slate-300 print:w-full print:justify-center">
                                    <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400 print:text-slate-500">Bild {fIdx + 1}</span>
                                    <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain print:max-h-[220px]" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : ex.image ? (
                            <div className="lg:w-1/2 shrink-0 flex justify-center w-full print:w-full print:justify-start">
                              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex print:bg-white print:border-slate-300">
                                <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[300px] object-contain print:max-h-[320px]" />
                              </div>
                            </div>
                          ) : null}
                          
                          {/* Details Grid */}
                          <div className={(ex.frames && ex.frames.length > 0) || ex.image ? "lg:w-1/2 w-full print:w-full" : "w-full"}>
                            <div className="grid grid-cols-2 gap-4 print:gap-3">
                              {ex.goal && (
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Target className="w-4 h-4" /> Trainingsziel</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(Array.isArray(ex.goal) ? ex.goal : [ex.goal]).map((g, i) => (
                                      <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm print:border-slate-300">{g}</span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {ex.type && (
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Activity className="w-4 h-4" /> Trainingstyp</span>
                                  <span className="font-medium text-slate-900">{ex.type}</span>
                                </div>
                              )}
                              {ex.players && (
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Users className="w-4 h-4" /> Spieleranzahl</span>
                                  <span className="font-medium text-slate-900">{ex.players}</span>
                                </div>
                              )}
                              {ex.gamePhase && (() => {
                                const p = parseGamePhase(ex.gamePhase);
                                const cfg = p.mainPhase ? GAME_PHASES_DATA[p.mainPhase] : undefined;
                                return (
                                  <div className="flex flex-col gap-1.5 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                      <RefreshCcw className="w-4 h-4" /> Spielphase & Unterphasen
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className={`inline-flex items-center gap-1 font-bold rounded-md px-2 py-0.5 border text-xs ${
                                        cfg?.color.badge || "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      }`}>
                                        <span>{cfg?.icon || "🔄"}</span>
                                        <span>{p.mainPhase || ex.gamePhase}</span>
                                      </span>
                                      {p.subPhases.map((s, idx) => (
                                        <span key={idx} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-xs">
                                          {s}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}
                              {ex.phase && (
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><RefreshCcw className="w-4 h-4" /> Trainingsphase</span>
                                  <span className="font-medium text-slate-900">{ex.phase}</span>
                                </div>
                              )}
                              {ex.principle && (
                                <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> Prinzip</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(Array.isArray(ex.principle) ? ex.principle : [ex.principle]).map((p, i) => (
                                      <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm print:border-slate-300">{p}</span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Text Sections */}
                        <div className="space-y-6 pb-6 print:space-y-4 print:pb-0">
                          {ex.procedure && (
                            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                              <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs print:bg-emerald-50"><ClipboardList className="w-4 h-4" /></div>
                                Ablauf
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.procedure}</p>
                            </div>
                          )}

                          {ex.variations && (
                            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                              <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                                <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs print:bg-amber-50">🔄</div>
                                Variationsmöglichkeiten
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.variations}</p>
                            </div>
                          )}

                          {ex.coaching && (
                            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                              <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                                <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs print:bg-purple-50"><Megaphone className="w-4 h-4" /></div>
                                Coachingpunkte
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.coaching}</p>
                            </div>
                          )}
                        </div>

                        {/* Ratings and comments section */}
                        <ExerciseRatings exercise={ex} />

                        {/* Print-Only Brand Footer */}
                        <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-4 text-slate-400 text-[10px]">
                          <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
                          <div>https://coachcanvas.de</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end gap-3 print:hidden">
                    <DialogClose render={<Button variant="outline" />}>
                      Schließen
                    </DialogClose>
                    <Button 
                      onClick={() => {
                        if (onCopyGraphic) onCopyGraphic(ex);
                      }} 
                      variant="outline" 
                      className="flex items-center gap-2 border-slate-200 hover:bg-slate-50 text-slate-800 font-bold rounded-xl transition-all h-10 px-4"
                      title="Auf Basis dieser Übung eine neue erstellen"
                    >
                      <Copy className="w-4 h-4 text-slate-500" /> Kopieren
                    </Button>
                    <Button 
                      onClick={() => {
                        const html = generateExerciseHtml(ex);
                        downloadStandaloneHtml(`${ex.name.replace(/\s+/g, "_")}.html`, html);
                      }} 
                      variant="outline" 
                      className="flex items-center gap-2 border-emerald-250 hover:bg-emerald-50 text-emerald-800 font-bold rounded-xl transition-all h-10 px-4"
                      title="Als eigenständige, offline-fähige HTML-Datei herunterladen"
                    >
                      <Download className="w-4 h-4 text-emerald-600" /> HTML exportieren
                    </Button>
                    <Button onClick={() => handleShare(ex)} variant="default" className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all h-10 px-4">
                      {copiedId === ex.id ? (
                        <>
                          <Check className="w-4 h-4" />
                          Link kopiert!
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4" />
                          Übung teilen
                        </>
                      )}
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
                  title="Übung kopieren"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (onCopyGraphic) onCopyGraphic(ex);
                  }}
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button 
                  variant="secondary" 
                  size="icon" 
                  className="shadow-sm"
                  title="Übung bearbeiten"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    handleEditClick(ex);
                  }}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                {(isSuperuser || (user?.uid && (ex.createdBy === user.uid || ex.trainerId === user.uid))) && (
                  <Button 
                    variant="destructive" 
                    size="icon" 
                    className="shadow-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setDeleteId(ex.id!);
                      setDeletePassword("");
                      setDeleteError(false);
                      setDeleteErrorMsg("");
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Übung endgültig löschen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-600 font-semibold leading-relaxed">
              Bist du sicher, dass du diese Übung unwiderruflich löschen möchtest? Diese Aktion kann nicht rückgängig gemacht werden.
            </p>
            {deleteErrorMsg && (
              <p className="text-xs text-red-500 font-semibold bg-red-50 border border-red-200 p-2.5 rounded-xl leading-relaxed">
                {deleteErrorMsg}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteId(null); setDeletePassword(""); setDeleteError(false); setDeleteErrorMsg(""); }} className="rounded-xl">Abbrechen</Button>
            <Button variant="destructive" onClick={confirmDelete} className="rounded-xl font-bold bg-red-600 hover:bg-red-700">Löschen bestätigen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Password Dialog */}
      <Dialog open={!!editId} onOpenChange={(open) => !open && setEditId(null)}>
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
