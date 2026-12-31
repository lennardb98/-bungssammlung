import { ExercisePicture } from "./ExercisePicture";
import { PlayExerciseButton } from "./ExercisePlayer";
import { hasDrawing, hasPicture } from "../lib/exercisePictures";
import React, { useState, useEffect } from "react";
import { subscribeToExercises, deleteExercise, updateExercise, setExerciseSharing, subscribeToClubs, subscribeToUsers } from "@/lib/db";
import { Club, Exercise, ExerciseSharing, UserProfile } from "@/types";
import { SHARE_LABELS, exerciseOwner, inSameClub, isSharedWith } from "../lib/clubs";
import { isInPackage, planStatus } from "../lib/plans";
import { getExerciseShareLink, generateExerciseHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "./AuthProvider";
import { EmptyState, LoadingState } from "./EmptyState";
import { Search, Folder, Trash2, Target, Activity, Users, RefreshCcw, Lightbulb, Wrench, User, ClipboardList, Megaphone, Filter, Printer, X, Star, Edit, PenTool, Shield, Eye, EyeOff, Share2, Check, Copy, UploadCloud, Pencil, Download, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ExerciseRatings } from "./ExerciseRatings";
import { parseGamePhase, GAME_PHASES_DATA, matchesExerciseGamePhase, getGamePhaseFilterLabel } from "../lib/gamePhases";
import { GamePhaseSelect, resolvePhaseInfo } from "./GamePhaseSelect";
import { NeedsKeepers, PlayerCountFilter } from "./PlayerCountFilter";
import { AddToSession } from "./AddToSession";
import { ANY_PLAYERS, matchPlayers, playersLabel, playersText, type PlayerSearch } from "../lib/playerCount";
import { PrincipleSelect } from "./PrincipleSelect";
import { matchesExercisePrinciple, getPrincipleGroup } from "../lib/principles";
import { UploadTab } from "./UploadTab";
import { Popup } from "@/components/ui/Popup";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
interface BrowseTabProps {
  onEditGraphic?: (exercise: Exercise) => void;
  onCopyGraphic?: (exercise: Exercise) => void;
  onNavigateToDesigner?: () => void;
  onOpenPlan?: () => void;
  /** Neue Einheit mit dieser Übung beginnen. Fehlt es, ist der Kalender für dieses Konto gesperrt. */
  onPlanSession?: (exerciseId: string) => void;
}

export function BrowseTab({ onEditGraphic, onCopyGraphic, onNavigateToDesigner, onOpenPlan, onPlanSession }: BrowseTabProps = {}) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer, isGuest } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [exercisesLoaded, setExercisesLoaded] = useState(false);
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  
  const [filterGamePhases, setFilterGamePhases] = useState<string[]>([]);
  const [filterPhase, setFilterPhase] = useState("all");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [filterGoal, setFilterGoal] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterPlayers, setFilterPlayers] = useState<PlayerSearch>(ANY_PLAYERS);
  const filtersPlayers = filterPlayers.players !== null || filterPlayers.keepers !== null;
  const [filterPrinciples, setFilterPrinciples] = useState<string[]>([]);
  const [filterTrainer, setFilterTrainer] = useState("all");
  const [filterFavorite, setFilterFavorite] = useState(false);
  const [filterClub, setFilterClub] = useState("all");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [sharingError, setSharingError] = useState("");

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

  const [deleteErrorMsg, setDeleteErrorMsg] = useState("");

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
      setExercisesLoaded(true);
    });
    // Nutzerliste nur für Admins (Trainernamen sonst aus den Übungen)
    const unsubscribeUsers = isAdmin ? subscribeToUsers(setAllUsers) : () => {};
    return () => {
      unsubscribeEx();
      unsubscribeUsers();
    };
  }, []);

  const myClub = profile?.clubId;
  const readOnly = planStatus(profile) === "expired";
  useEffect(() => (myClub ? subscribeToClubs(setClubs) : undefined), [myClub]);
  const isFromOtherClub = (ex: Exercise) => !!myClub && !!ex.clubId && ex.clubId !== myClub;
  const clubName = (ex: Exercise) => clubs.find((c) => c.id === ex.clubId)?.name || "Anderer Verein";

  const changeSharing = async (ex: Exercise, sharing: ExerciseSharing) => {
    setSharingError("");
    try {
      await setExerciseSharing(ex.id!, sharing);
    } catch (error) {
      console.error("Freigabe nicht gespeichert:", error);
      setSharingError(ex.id!);
    }
  };

  const handleDeleteExercise = async (exerciseId: string) => {
    const ex = exercises.find(e => e.id === exerciseId);
    const canDelete = isSuperuser || (user?.uid && (ex?.createdBy === user.uid || ex?.trainerId === user.uid));
    
    if (!canDelete) {
      setDeleteErrorMsg("Nur der Ersteller dieser Übung und der Superuser dürfen sie löschen.");
      return;
    }

    try {
      await deleteExercise(exerciseId);
    } catch (error: any) {
      console.error("Error deleting:", error);
      setDeleteErrorMsg("Fehler beim Löschen der Übung.");
    }
  };

  // Wie in den Datenbank-Regeln: Ersteller, zugeordneter Trainer und Admins des Vereins
  const canEditExercise = (ex: Exercise) =>
    !readOnly && ((isAdmin && inSameClub(profile, ex)) || (!!user?.uid && (ex.createdBy === user.uid || ex.trainerId === user.uid)));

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
    
    const canSee = readOnly || canSeeAll || isCreator || isAssignedTrainer || isVisibleViaPermissions || isSharedWith(ex, myClub) || isInPackage(ex, profile);
    
    if (!canSee) return false;

    // Filter out hidden exercises unless superuser
    if (ex.isHidden && !isSuperuser) return false;

    return true;
  });

  // Trainingsphase = Aufwärmen/Hauptteil/Schlussteil. Ältere hochgeladene Übungen haben dort versehentlich die Spielphase stehen.
  const trainingPhaseOf = (e: Exercise) => {
    const p = (e.phase || "").trim();
    return p && p !== (e.gamePhase || "").trim() ? p : "";
  };
  const uniquePhases = Array.from(new Set(visibleExercises.map(trainingPhaseOf).filter(Boolean)));
  const uniqueGoals = Array.from(new Set(visibleExercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])).map(g => g?.trim()).filter(Boolean)));
  const uniqueTypes = Array.from(new Set(visibleExercises.map(e => e.type?.trim()).filter(Boolean)));
  const uniquePrinciples = Array.from(new Set(visibleExercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])).map(p => p?.trim()).filter(Boolean)));
  const hasOtherClubs = visibleExercises.some(isFromOtherClub);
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
    const matchesPhase = filterPhase === "all" || trainingPhaseOf(ex) === filterPhase;
    const matchesGoal = filterGoal === "all" || (Array.isArray(ex.goal) ? ex.goal.includes(filterGoal) : ex.goal?.trim() === filterGoal);
    const matchesType = filterType === "all" || ex.type?.trim() === filterType;
    const matchesPlayers = matchPlayers(ex, filterPlayers) !== null;
    const matchesPrinciple = matchesExercisePrinciple(ex.principle, filterPrinciples);
    const matchesTrainer = filterTrainer === "all" || getTrainerName(ex) === filterTrainer;
    const matchesFavorite = !filterFavorite || favorites.includes(ex.id!);

    const matchesClub = filterClub === "all" || isFromOtherClub(ex) === (filterClub === "other");

    return matchesClub && matchesSearch && matchesGamePhase && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple && matchesTrainer && matchesFavorite;
  });

  const hasActiveFilters = filterGamePhases.length > 0 || filterPhase !== "all" || filterGoal !== "all" || filterType !== "all" || filtersPlayers || filterPrinciples.length > 0 || filterTrainer !== "all" || filterClub !== "all" || filterFavorite || searchTerm !== "";

  const clearFilters = () => {
    setSearchTerm("");
    setFilterGamePhases([]);
    setFilterPhase("all");
    setFilterGoal("all");
    setFilterType("all");
    setFilterPlayers(ANY_PLAYERS);
    setFilterPrinciples([]);
    setFilterTrainer("all");
    setFilterClub("all");
    setFilterFavorite(false);
  };

  return (
    <div className="space-y-8">
      {/* Floating Search Button */}
      {isScrolled && !isSearchOpen && (
        <Button
          className="fixed bottom-24 md:bottom-6 right-6 rounded-full w-14 h-14 shadow-xl bg-emerald-700 hover:bg-emerald-800 text-white z-50 flex items-center justify-center transition-all hover:scale-105"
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
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <Input 
                placeholder="Suchen nach Name, Ziel, Phase, Trainer..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-11 h-12 bg-slate-50 border-slate-200 focus-visible:ring-emerald-500 rounded-xl text-base w-full shadow-sm"
                autoFocus
              />
            </div>
            <Button aria-label="Suche schließen" 
              variant="ghost" 
              size="icon" 
              className="shrink-0 rounded-full bg-slate-100 hover:bg-slate-200"
              onClick={() => setIsSearchOpen(false)}
            >
              <X className="w-5 h-5 text-slate-600" />
            </Button>
          </div>
        </div>
      )}

      {/* Search & Filter Section */}
      <div id="uebungssuche" className="scroll-mt-20 bg-white px-4 py-4 sm:px-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
              <Folder className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">Übungssammlung</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {filteredExercises.length} {filteredExercises.length === 1 ? 'Übung' : 'Übungen'} gefunden
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="hidden sm:inline-flex text-slate-600 hover:text-slate-900 hover:bg-slate-100 h-8 px-2.5 rounded-lg text-xs font-medium cursor-pointer">
                <X className="w-3.5 h-3.5 mr-1" />
                Zurücksetzen
              </Button>
            )}
            {!readOnly && <Button
              onClick={() => setIsUploadModalOpen(true)}
              size="sm"
              variant="outline"
              className="border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg gap-1.5 font-medium text-xs h-8 px-3 transition-colors cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5 text-slate-600" />
              <span>Hochladen</span>
            </Button>}
            {onNavigateToDesigner && (
              <Button 
                onClick={onNavigateToDesigner}
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg gap-1.5 font-medium text-xs h-8 px-3 shadow-2xs transition-colors cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Neue Übung</span>
              </Button>
            )}
          </div>
        </div>

        {/* Upload Exercise Modal */}
        <Dialog open={isUploadModalOpen} onOpenChange={setIsUploadModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border border-slate-200/80 shadow-xl bg-white">
            <DialogHeader className="sr-only">
              <DialogTitle>Übung hochladen</DialogTitle>
            </DialogHeader>
            <UploadTab />
          </DialogContent>
        </Dialog>

        {/* Search Input & Quick Filter */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input 
              placeholder="Suchen nach Name, Ziel, Phase, Trainer..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 pr-8 h-9 text-xs bg-slate-50/70 border-slate-200/80 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-slate-300 rounded-lg transition-colors"
            />
            {searchTerm && (
              <button 
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600 p-0.5 rounded-lg cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {/* Handy: Filter hinter einem Knopf, damit die Übungen sofort sichtbar sind */}
          {(() => {
            const activeCount = [
              filterGamePhases.length > 0, filterPhase !== "all", filterGoal !== "all", filterType !== "all",
              filtersPlayers, filterPrinciples.length > 0, filterTrainer !== "all", filterClub !== "all"
            ].filter(Boolean).length;
            return (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowFiltersMobile(v => !v)}
                aria-expanded={showFiltersMobile}
                aria-controls="exercise-filter-grid"
                className={`sm:hidden h-9 px-3 rounded-lg gap-1.5 text-xs font-medium shrink-0 ${activeCount > 0 || showFiltersMobile ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "bg-white text-slate-700 border-slate-200"}`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filter{activeCount > 0 ? ` (${activeCount})` : ""}</span>
              </Button>
            );
          })()}
          <Button 
            variant={filterFavorite ? "default" : "outline"} 
            aria-label="Favoriten"
            aria-pressed={filterFavorite}
            onClick={() => setFilterFavorite(!filterFavorite)}
            size="sm"
            className={`h-9 px-3 rounded-lg gap-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              filterFavorite 
                ? 'bg-amber-500 hover:bg-amber-600 text-white border-transparent shadow-2xs' 
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${filterFavorite ? 'fill-white' : 'text-amber-500'}`} />
            <span className="hidden sm:inline">Favoriten</span>
            {favorites.length > 0 && (
              <span className={`text-2xs tabular-nums px-1 rounded-lg ${filterFavorite ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {favorites.length}
              </span>
            )}
          </Button>
        </div>
        
        {/* Secondary Filter Dropdowns */}
        <div id="exercise-filter-grid" className={`${showFiltersMobile ? "grid" : "hidden"} sm:grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-8 gap-2.5 pt-1`}>
          <PlayerCountFilter className="col-span-2" value={filterPlayers} onChange={setFilterPlayers} />

          <div className="space-y-1 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between h-5">
              <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center gap-1">
                Spielphase
              </label>
              {filterGamePhases.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterGamePhases([])}
                  className="text-2xs text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
                >
                  Abwählen ({filterGamePhases.length})
                </button>
              )}
            </div>
            <GamePhaseSelect
              multiple
              selectedValues={filterGamePhases}
              onValuesChange={setFilterGamePhases}
              placeholder="Alle Spielphasen"
              variant="compact"
              className="bg-slate-50/70 border-slate-200/80 min-h-[34px] rounded-lg hover:bg-slate-100 transition-colors w-full font-medium text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center">Trainingsphase</label>
            <Select value={filterPhase} onValueChange={setFilterPhase} items={{ all: "Alle Trainingsphasen" }}>
              <SelectTrigger className="w-full bg-slate-50/70 border-slate-200/80 h-[34px] text-xs rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Trainingsphasen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Trainingsphasen</SelectItem>
                {uniquePhases.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center">Trainingsziel</label>
            <Select value={filterGoal} onValueChange={setFilterGoal} items={{ all: "Alle Ziele" }}>
              <SelectTrigger className="w-full bg-slate-50/70 border-slate-200/80 h-[34px] text-xs rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Ziele" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Ziele</SelectItem>
                {uniqueGoals.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center">Trainingstyp</label>
            <Select value={filterType} onValueChange={setFilterType} items={{ all: "Alle Typen" }}>
              <SelectTrigger className="w-full bg-slate-50/70 border-slate-200/80 h-[34px] text-xs rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Typen" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Typen</SelectItem>
                {uniqueTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between h-5">
              <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center gap-1">
                Taktische Prinzipien
              </label>
              {filterPrinciples.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterPrinciples([])}
                  className="text-2xs text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
                >
                  Abwählen ({filterPrinciples.length})
                </button>
              )}
            </div>
            <PrincipleSelect
              multiple
              selectedValues={filterPrinciples}
              onValuesChange={setFilterPrinciples}
              placeholder="Alle Prinzipien"
              variant="compact"
              className="bg-slate-50/70 border-slate-200/80 min-h-[34px] rounded-lg hover:bg-slate-100 transition-colors w-full font-medium text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center">Trainer</label>
            <Select value={filterTrainer} onValueChange={setFilterTrainer} items={{ all: "Alle Trainer" }}>
              <SelectTrigger className="w-full bg-slate-50/70 border-slate-200/80 h-[34px] text-xs rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Trainer" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Trainer</SelectItem>
                {uniqueTrainers.map(t => <SelectItem key={t as string} value={t as string}>{t as string}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {(hasOtherClubs || filterClub !== "all") && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 ml-0.5 h-5 flex items-center">Verein</label>
              <Select value={filterClub} onValueChange={setFilterClub} items={{ all: "Alle Vereine", own: "Mein Verein", other: "Andere Vereine" }}>
                <SelectTrigger className="w-full bg-slate-50/70 border-slate-200/80 h-[34px] text-xs rounded-lg hover:bg-slate-100 transition-colors"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle Vereine</SelectItem>
                  <SelectItem value="own">Mein Verein</SelectItem>
                  <SelectItem value="other">Andere Vereine</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="sm:hidden col-span-2 h-9 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 flex items-center justify-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" /> Filter zurücksetzen
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowFiltersMobile(false);
              // Die Filter klappen zu, deshalb zurück zum Anfang der Treffer
              requestAnimationFrame(() => document.getElementById("uebungssuche")?.scrollIntoView({ block: "start", behavior: "instant" }));
            }}
            className="sm:hidden col-span-2 h-11 rounded-lg bg-emerald-700 text-sm font-semibold text-white"
          >
            {filteredExercises.length === 0 ? "Keine passenden Übungen" : filteredExercises.length === 1 ? "1 Übung anzeigen" : `${filteredExercises.length} Übungen anzeigen`}
          </button>
        </div>

        {/* Active Game Phase Badges when game phases are selected */}
        {filterGamePhases.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 text-xs">
            <span className="text-slate-500 font-medium flex items-center gap-1 text-2xs">
              Spielphasen:
            </span>
            {filterGamePhases.map((phaseItem) => {
              const info = resolvePhaseInfo(phaseItem);
              const label = info?.subPhase || phaseItem.replace(/^.*:\s*/, "");
              const icon = info?.config?.icon || "⚽";

              return (
                <span
                  key={phaseItem}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg font-medium border border-slate-200/80 text-2xs bg-slate-50 text-slate-700"
                >
                  <span className="text-2xs">{icon}</span>
                  <span>{label}</span>
                  <button
                    type="button"
                    onClick={() => setFilterGamePhases((prev) => prev.filter((p) => p !== phaseItem))}
                    className="ml-0.5 p-0.5 text-slate-500 hover:text-rose-600 rounded-lg cursor-pointer"
                    title={`„${phaseItem}“ entfernen`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => setFilterGamePhases([])}
              className="text-slate-500 hover:text-rose-600 text-2xs font-medium ml-1 cursor-pointer"
            >
              Alle entfernen
            </button>
          </div>
        )}

        {/* Active Principle Badges when principles are selected */}
        {filterPrinciples.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 text-xs">
            <span className="text-slate-500 font-medium flex items-center gap-1 text-2xs">
              Prinzipien:
            </span>
            {filterPrinciples.map((principle) => (
              <span
                key={principle}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg font-medium border border-slate-200/80 text-2xs bg-slate-50 text-slate-700"
              >
                <span>{principle}</span>
                <button
                  type="button"
                  onClick={() => setFilterPrinciples((prev) => prev.filter((p) => p !== principle))}
                  className="ml-0.5 p-0.5 text-slate-500 hover:text-rose-600 rounded-lg cursor-pointer"
                  title={`„${principle}“ entfernen`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => setFilterPrinciples([])}
              className="text-slate-500 hover:text-rose-600 text-2xs font-medium ml-1 cursor-pointer"
            >
              Alle entfernen
            </button>
          </div>
        )}
      </div>

      {profile?.plan === "planung" && profile.exercisePackage !== "plus" && !readOnly && onOpenPlan && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 print:hidden">
          <p className="min-w-[200px] flex-1 text-sm text-slate-700">Du siehst das <b>Basis-Paket</b>. Im Plus-Paket gibt es weitere Übungen.</p>
          <Button size="sm" variant="outline" className="shrink-0" onClick={onOpenPlan}>Ansehen</Button>
        </div>
      )}

      {!exercisesLoaded ? (
        <div className="bg-white rounded-2xl border border-slate-200 border-dashed">
          <LoadingState label="Übungen werden geladen …" />
        </div>
      ) : exercises.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 border-dashed">
          <EmptyState
            icon={<ClipboardList className="w-8 h-8" />}
            title="Noch keine Übungen vorhanden"
            description="Zeichne deine erste Übung im Grafik-Editor oder lade eine vorhandene Skizze hoch."
            actions={
              <>
                {onNavigateToDesigner && (
                  <Button onClick={onNavigateToDesigner} size="sm" className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg gap-1.5 cursor-pointer">
                    <PenTool className="w-4 h-4" />
                    Neue Übung zeichnen
                  </Button>
                )}
                {!readOnly && <Button onClick={() => setIsUploadModalOpen(true)} size="sm" variant="outline" className="rounded-lg gap-1.5 cursor-pointer">
                  <UploadCloud className="w-4 h-4" />
                  Skizze hochladen
                </Button>}
              </>
            }
          />
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 border-dashed">
          <EmptyState
            icon={<Search className="w-8 h-8" />}
            title="Keine passenden Übungen"
            description="Zu deiner Suche und den gewählten Filtern gibt es keine Übungen."
            actions={
              hasActiveFilters && (
                <Button onClick={clearFilters} size="sm" variant="outline" className="rounded-lg gap-1.5 cursor-pointer">
                  <X className="w-4 h-4" />
                  Filter zurücksetzen
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredExercises.map(ex => (
            <div key={ex.id} className="relative group h-full">
              <Dialog>
                <Card className="overflow-hidden flex flex-col relative rounded-xl border border-slate-200/70 bg-white hover:border-slate-300 hover:shadow-xs transition-all h-full group">
                  <DialogTrigger render={<button className="absolute inset-0 z-10 cursor-pointer w-full h-full opacity-0" aria-label={`View details for ${ex.name}`} />} />
                  {/* Ganzes Zoom-Bild zeigen. Rand in Rasengrün nur bei Zeichnungen (nur sie haben imageCropped), nicht bei hochgeladenen Bildern. */}
                  <div className={`h-44 sm:h-48 relative border-b border-slate-100 overflow-hidden flex items-center justify-center ${hasDrawing(ex) ? "bg-[#16a34a]" : "bg-slate-50"}`}>
                    <ExercisePicture 
                      of={ex} lazy 
                      alt={ex.name} 
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-200" 
                    />
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className={`h-7 w-7 rounded-lg transition-all absolute top-2.5 right-2.5 z-20 shadow-2xs cursor-pointer ${
                        favorites.includes(ex.id!) 
                          ? 'bg-amber-500 text-white hover:bg-amber-600' 
                          : 'bg-white/90 backdrop-blur-xs text-slate-500 hover:text-amber-500 hover:bg-white'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(ex.id!);
                      }}
                      title={favorites.includes(ex.id!) ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen"}
                    >
                      <Star className={`w-3.5 h-3.5 ${favorites.includes(ex.id!) ? 'fill-current' : ''}`} />
                    </Button>
                  </div>
                  <CardHeader className="p-3.5 pb-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-sm font-semibold text-slate-900 tracking-tight line-clamp-1 group-hover:text-emerald-700 transition-colors">
                        {ex.name}
                      </CardTitle>
                      {isSuperuser && ex.isHidden && (
                        <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded-lg border border-amber-200/80">
                          Versteckt
                        </span>
                      )}
                      {!!myClub && isSharedWith(ex, myClub) && !isFromOtherClub(ex) && (
                        <span className="shrink-0 text-2xs font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded-lg border border-emerald-200/80">
                          {ex.scope === "global" ? "Für alle geteilt" : "Im Verein geteilt"}
                        </span>
                      )}
                    </div>
                    {ex.trainer && (
                      <p className="text-2xs text-slate-500 font-medium flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-300"/> von {getTrainerName(ex)}
                      </p>
                    )}
                    {isFromOtherClub(ex) && <p className="text-2xs font-semibold text-emerald-800">{readOnly ? "Probe-Übung" : isInPackage(ex, profile) ? "Aus deinem Übungspaket" : `Geteilt von ${clubName(ex)}`}</p>}
                  </CardHeader>
                  <CardContent className="p-3.5 pt-1.5 flex-1 flex flex-col justify-end">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 font-medium">
                      {ex.type && <span>{ex.type}</span>}
                      {ex.players && (
                        <>
                          {ex.type && <span className="text-slate-300">•</span>}
                          <span>{playersLabel(ex)}</span>
                          <NeedsKeepers count={matchPlayers(ex, filterPlayers)?.needsKeepers} />
                        </>
                      )}
                      {ex.goal && (
                        <>
                          {(ex.type || ex.players) && <span className="text-slate-300">•</span>}
                          <span className="truncate max-w-[140px]">{Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal}</span>
                        </>
                      )}
                      {ex.ratings && ex.ratings.length > 0 && (
                        <span className="ml-auto inline-flex items-center gap-0.5 text-amber-700 font-semibold text-xs tabular-nums">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          {(ex.ratings.reduce((acc, r) => acc + r.rating, 0) / ex.ratings.length).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
                 <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl gap-0 print:max-h-none print:h-auto print:overflow-visible print:border-none print:shadow-none bg-white">
                  <DialogHeader className="px-6 py-4 pr-12 shrink-0 bg-white border-b border-slate-100 text-left print:hidden">
                    <p className="text-2xs font-medium text-slate-600 text-left">
                      {[
                        ex.type,
                        playersLabel(ex) || null,
                        ex.trainer ? `Trainer: ${getTrainerName(ex)}` : null,
                        isFromOtherClub(ex) ? `Verein: ${clubName(ex)}` : null
                      ].filter(Boolean).join(" · ")}
                    </p>
                    <DialogTitle className="text-lg font-bold text-slate-900 tracking-tight text-left mt-0.5">{ex.name}</DialogTitle>
                  </DialogHeader>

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
                            <p className="text-xs font-semibold text-slate-500">Digitales Trainingsarchiv</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-700">Übungsdatenblatt</p>
                          <p className="text-2xs font-medium text-slate-500">Gedruckt am {new Date().toLocaleDateString('de-DE')}</p>
                        </div>
                      </div>

                      <div className="hidden print:block pb-4 border-b-2 border-slate-200 mb-4">
                        <h2 className="text-xl font-black text-slate-900">{ex.name}</h2>
                        {ex.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-600"><User className="w-4 h-4"/> Trainer: {getTrainerName(ex)}</p>}
                      </div>

                      {isIframe && (
                        <div className="mb-6 p-4 rounded-xl border border-amber-200/80 bg-amber-50/40 flex items-start gap-3 print:hidden">
                          <div className="bg-amber-100 p-2 rounded-lg text-amber-800 shrink-0 mt-0.5">
                            <Printer className="w-4 h-4" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="font-semibold text-slate-900 text-xs leading-none">
                              Hinweis: Drucken im Vorschaufenster eingeschränkt
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              Da diese App im Vorschaufenster (iframe) läuft, blockiert der Webbrowser standardmäßig den Druckbefehl.
                              Um die Übung zu drucken oder als PDF zu speichern, klicke oben rechts auf <strong>„In neuem Tab öffnen“</strong>.
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="space-y-6 print:space-y-6">
                        <div className="flex flex-col lg:flex-row gap-6 items-start print:flex-col print:gap-6">
                          {/* Image Section */}
                          {ex.frames && ex.frames.length > 0 ? (
                            <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full print:grid print:grid-cols-2 print:gap-3 print:w-full print:overflow-visible print:pb-0">
                              {ex.frames.map((frame, fIdx) => (
                                <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative print:w-full print:h-auto print:break-inside-avoid">
                                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50/60 p-2 inline-flex relative print:bg-white print:border-slate-300 print:w-full print:justify-center">
                                    <span className="absolute top-1 left-2 text-2xs font-medium text-slate-500 print:text-slate-600">Bild {fIdx + 1}</span>
                                    <ExercisePicture of={frame} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain print:max-h-[220px]" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : hasPicture(ex) ? (
                            <div className="lg:w-1/2 shrink-0 flex justify-center w-full print:w-full print:justify-start">
                              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50/60 p-2 inline-flex print:bg-white print:border-slate-300">
                                <ExercisePicture of={ex} alt={ex.name} className="max-w-full max-h-[300px] object-contain print:max-h-[320px]" />
                              </div>
                            </div>
                          ) : null}
                          
                          {/* Details Grid */}
                          <div className={hasPicture(ex) ? "lg:w-1/2 w-full print:w-full" : "w-full"}>
                            <PlayExerciseButton exercise={ex} name={ex.name} className="mb-4 w-full sm:w-auto" />
                            <dl className="divide-y divide-slate-100 border-y border-slate-100 print:border-slate-200">
                              {ex.goal && (
                                <div className="py-2.5 flex flex-col gap-1">
                                  <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5"><Target className="w-3.5 h-3.5" /> Trainingsziel</dt>
                                  <dd className="text-xs font-semibold text-slate-900">
                                    {(Array.isArray(ex.goal) ? ex.goal : [ex.goal]).join(" · ")}
                                  </dd>
                                </div>
                              )}
                              {ex.type && (
                                <div className="py-2.5 flex items-center justify-between gap-4">
                                  <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> Trainingstyp</dt>
                                  <dd className="text-xs font-semibold text-slate-900 text-right">{ex.type}</dd>
                                </div>
                              )}
                              {ex.players && (
                                <div className="py-2.5 flex items-center justify-between gap-4">
                                  <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Spieleranzahl</dt>
                                  <dd className="text-xs font-semibold text-slate-900 tabular-nums text-right">{playersText(ex)}</dd>
                                </div>
                              )}
                              {ex.gamePhase && (() => {
                                const p = parseGamePhase(ex.gamePhase);
                                const cfg = p.mainPhase ? GAME_PHASES_DATA[p.mainPhase] : undefined;
                                return (
                                  <div className="py-2.5 flex flex-col gap-1">
                                    <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5">
                                      <RefreshCcw className="w-3.5 h-3.5" /> Spielphase & Unterphasen
                                    </dt>
                                    <dd className="text-xs font-semibold text-slate-900">
                                      {cfg?.icon ? `${cfg.icon} ` : ""}{p.mainPhase || ex.gamePhase}
                                      {p.subPhases.length > 0 && (
                                        <span className="font-normal text-slate-600"> · {p.subPhases.join(", ")}</span>
                                      )}
                                    </dd>
                                  </div>
                                );
                              })()}
                              {trainingPhaseOf(ex) && (
                                <div className="py-2.5 flex items-center justify-between gap-4">
                                  <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5"><RefreshCcw className="w-3.5 h-3.5" /> Trainingsphase</dt>
                                  <dd className="text-xs font-semibold text-slate-900 text-right">{trainingPhaseOf(ex)}</dd>
                                </div>
                              )}
                              {ex.principle && (
                                <div className="py-2.5 flex flex-col gap-1">
                                  <dt className="text-2xs font-medium text-slate-600 flex items-center gap-1.5"><Lightbulb className="w-3.5 h-3.5" /> Prinzip</dt>
                                  <dd className="text-xs font-semibold text-slate-900">
                                    {(Array.isArray(ex.principle) ? ex.principle : [ex.principle]).join(" · ")}
                                  </dd>
                                </div>
                              )}
                            </dl>
                          </div>
                        </div>

                        {/* Text Sections */}
                        <div className="divide-y divide-slate-100 border-t border-slate-100 print:space-y-4 print:divide-none">
                          {ex.procedure && (
                            <div className="py-4 print:border print:border-slate-200 print:p-4 print:rounded-xl print:break-inside-avoid">
                              <h3 className="text-xs font-bold text-slate-900 mb-1.5 flex items-center gap-2 print:text-sm">
                                <ClipboardList className="w-4 h-4 text-emerald-700" />
                                Ablauf
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-xs sm:text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.procedure}</p>
                            </div>
                          )}

                          {ex.variations && (
                            <div className="py-4 print:border print:border-slate-200 print:p-4 print:rounded-xl print:break-inside-avoid">
                              <h3 className="text-xs font-bold text-slate-900 mb-1.5 flex items-center gap-2 print:text-sm">
                                <RefreshCcw className="w-4 h-4 text-amber-600" />
                                Variationsmöglichkeiten
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-xs sm:text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.variations}</p>
                            </div>
                          )}

                          {ex.coaching && (
                            <div className="py-4 print:border print:border-slate-200 print:p-4 print:rounded-xl print:break-inside-avoid">
                              <h3 className="text-xs font-bold text-slate-900 mb-1.5 flex items-center gap-2 print:text-sm">
                                <Megaphone className="w-4 h-4 text-slate-600" />
                                Coachingpunkte
                              </h3>
                              <p className="text-slate-600 whitespace-pre-wrap text-xs sm:text-sm leading-relaxed print:text-xs print:text-slate-800">{ex.coaching}</p>
                            </div>
                          )}
                        </div>

                        {myClub && !isGuest && user?.uid === exerciseOwner(ex) && (
                          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 print:hidden">
                            <Label htmlFor={`sharing-${ex.id}`} className="text-xs font-bold text-slate-900">Diese Übung teilen</Label>
                            <select
                              id={`sharing-${ex.id}`}
                              className="h-9 w-full max-w-md rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800"
                              value={ex.sharing || "default"}
                              onChange={(e) => changeSharing(ex, e.target.value as ExerciseSharing)}
                            >
                              <option value="default">Wie in meinem Profil: {SHARE_LABELS[profile?.shareExercises || "none"]}</option>
                              {Object.entries(SHARE_LABELS).map(([level, label]) => <option key={level} value={level}>{label}</option>)}
                            </select>
                            {sharingError === ex.id && <p role="alert" className="text-xs font-medium text-rose-700">Speichern hat nicht geklappt. Bitte noch einmal versuchen.</p>}
                          </div>
                        )}

                        {/* Ratings and comments section */}
                        <ExerciseRatings exercise={ex} />

                        {/* Print-Only Brand Footer */}
                        <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-4 text-slate-500 text-2xs">
                          <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
                          <div>https://coachcanvas.de</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0 flex flex-wrap justify-end gap-2 print:hidden">
                    <DialogClose render={<Button variant="outline" className="border-slate-200 text-slate-700 font-medium rounded-xl h-9 px-4 text-xs cursor-pointer" />}>
                      Schließen
                    </DialogClose>
                    {!readOnly && <Button 
                      onClick={() => {
                        if (onCopyGraphic) onCopyGraphic(ex);
                      }} 
                      variant="outline" 
                      className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-xl h-9 px-3.5 text-xs cursor-pointer"
                      title="Auf Basis dieser Übung eine neue erstellen"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-600" /> Kopieren
                    </Button>}
                    <Button 
                      onClick={() => {
                        const html = generateExerciseHtml(ex);
                        downloadStandaloneHtml(`${ex.name.replace(/\s+/g, "_")}.html`, html);
                      }} 
                      variant="outline" 
                      className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-xl h-9 px-3.5 text-xs cursor-pointer"
                      title="Als eigenständige, offline-fähige HTML-Datei herunterladen"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-700" /> HTML exportieren
                    </Button>
                    <Button onClick={() => handleShare(ex)} variant="outline" className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-xl h-9 px-3.5 text-xs cursor-pointer">
                      {copiedId === ex.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Link kopiert!
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          Link teilen
                        </>
                      )}
                    </Button>
                    {onPlanSession && !readOnly && <AddToSession exercise={ex} onNewSession={onPlanSession} />}
                  </div>
                </DialogContent>
              </Dialog>

              <div className="absolute top-2.5 left-2.5 opacity-0 group-hover:opacity-100 transition-opacity z-20 flex items-center gap-1">
                {isSuperuser && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className={`h-7 w-7 rounded-lg shadow-2xs cursor-pointer ${
                      ex.isHidden 
                        ? 'bg-amber-100/90 text-amber-700 hover:bg-amber-200' 
                        : 'bg-white/90 backdrop-blur-xs text-slate-600 hover:text-slate-900 hover:bg-white'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      updateExercise(ex.id!, { isHidden: !ex.isHidden });
                    }}
                    title={ex.isHidden ? "Übung einblenden" : "Übung verstecken"}
                  >
                    {ex.isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                  </Button>
                )}
                {!readOnly && <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7 rounded-lg bg-white/90 backdrop-blur-xs text-slate-600 hover:text-slate-900 hover:bg-white shadow-2xs cursor-pointer"
                  title="Übung kopieren"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (onCopyGraphic) onCopyGraphic(ex);
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>}
                {canEditExercise(ex) && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7 rounded-lg bg-white/90 backdrop-blur-xs text-slate-600 hover:text-slate-900 hover:bg-white shadow-2xs cursor-pointer"
                    title="Übung bearbeiten"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onEditGraphic?.(ex);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                )}
                {!readOnly && (isSuperuser || (user?.uid && (ex.createdBy === user.uid || ex.trainerId === user.uid))) && (
                  <HoldToDeleteButton 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7 rounded-lg bg-white/90 backdrop-blur-xs text-slate-500 hover:text-rose-600 hover:bg-white shadow-2xs cursor-pointer"
                    title="Übung löschen"
                    onHoldComplete={() => handleDeleteExercise(ex.id!)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </HoldToDeleteButton>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Popup
        isOpen={!!deleteErrorMsg}
        onClose={() => setDeleteErrorMsg("")}
        title="Übung nicht gelöscht"
        message={deleteErrorMsg}
        type="error"
      />

    </div>
  );
}

function DetailItem({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="space-y-1.5 p-3 rounded-lg shadow-sm border bg-white border-slate-200">
      <div className="flex items-center gap-2 text-slate-600">
        {icon}
        <p className="text-xs font-semibold">{label}</p>
      </div>
      <p className="text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}
