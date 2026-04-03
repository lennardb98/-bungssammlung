import React, { useState, useEffect } from "react";
import { getExercises, deleteExercise } from "@/lib/db";
import { Exercise } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Trash2, Target, Activity, Users, RefreshCcw, Lightbulb, Wrench, User, ClipboardList, Megaphone, Filter, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';

export function BrowseTab() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [filterPhase, setFilterPhase] = useState("all");
  const [filterGoal, setFilterGoal] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterPlayers, setFilterPlayers] = useState("all");
  const [filterPrinciple, setFilterPrinciple] = useState("all");
  const [filterMethods, setFilterMethods] = useState("all");

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState(false);

  useEffect(() => {
    const loadData = () => setExercises(getExercises());
    loadData();
    const interval = setInterval(loadData, 2000);
    return () => clearInterval(interval);
  }, []);

  const confirmDelete = () => {
    if (deletePassword === "1912") {
      if (deleteId) {
        deleteExercise(deleteId);
        setExercises(getExercises());
      }
      setDeleteId(null);
      setDeletePassword("");
      setDeleteError(false);
    } else {
      setDeleteError(true);
    }
  };

  const downloadPDF = async (id: string, name: string) => {
    const element = document.getElementById(`pdf-export-${id}`);
    if (!element) return;
    
    try {
      const dataUrl = await toPng(element, { 
        quality: 1.0, 
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          margin: '0',
        }
      });
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const elementWidth = element.offsetWidth;
      const elementHeight = element.offsetHeight;
      
      const ratio = elementWidth / elementHeight;
      
      let finalWidth = pdfWidth;
      let finalHeight = pdfWidth / ratio;
      
      if (finalHeight > pdfHeight) {
        finalHeight = pdfHeight;
        finalWidth = finalHeight * ratio;
      }
      
      const xOffset = (pdfWidth - finalWidth) / 2;
      
      pdf.addImage(dataUrl, 'PNG', xOffset, 0, finalWidth, finalHeight);
      pdf.save(`${name.replace(/\s+/g, '_')}.pdf`);
    } catch (error) {
      console.error("Error generating PDF", error);
    }
  };

  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase).filter(Boolean)));
  const uniqueGoals = Array.from(new Set(exercises.map(e => e.goal).filter(Boolean)));
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type).filter(Boolean)));
  const uniquePlayers = Array.from(new Set(exercises.map(e => e.players).filter(Boolean)));
  const uniquePrinciples = Array.from(new Set(exercises.map(e => e.principle).filter(Boolean)));
  const uniqueMethods = Array.from(new Set(exercises.map(e => e.methods).filter(Boolean)));

  const filteredExercises = exercises.filter(ex => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = (
      ex.name.toLowerCase().includes(searchLower) ||
      ex.goal.toLowerCase().includes(searchLower) ||
      ex.phase.toLowerCase().includes(searchLower) ||
      ex.type.toLowerCase().includes(searchLower) ||
      ex.principle.toLowerCase().includes(searchLower) ||
      (ex.trainer && ex.trainer.toLowerCase().includes(searchLower))
    );

    const matchesPhase = filterPhase === "all" || ex.phase === filterPhase;
    const matchesGoal = filterGoal === "all" || ex.goal === filterGoal;
    const matchesType = filterType === "all" || ex.type === filterType;
    const matchesPlayers = filterPlayers === "all" || ex.players === filterPlayers;
    const matchesPrinciple = filterPrinciple === "all" || ex.principle === filterPrinciple;
    const matchesMethods = filterMethods === "all" || ex.methods === filterMethods;

    return matchesSearch && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple && matchesMethods;
  });

  const hasActiveFilters = filterPhase !== "all" || filterGoal !== "all" || filterType !== "all" || filterPlayers !== "all" || filterPrinciple !== "all" || filterMethods !== "all" || searchTerm !== "";

  const clearFilters = () => {
    setSearchTerm("");
    setFilterPhase("all");
    setFilterGoal("all");
    setFilterType("all");
    setFilterPlayers("all");
    setFilterPrinciple("all");
    setFilterMethods("all");
  };

  return (
    <div className="space-y-8">
      {/* Search & Filter Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2.5 rounded-xl text-blue-600">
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

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <Input 
            placeholder="Suchen nach Name, Ziel, Phase, Trainer..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-12 h-14 text-base bg-slate-50 border-slate-200 focus-visible:ring-blue-500 focus-visible:bg-white rounded-xl shadow-sm transition-colors"
          />
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Spielphase</label>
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
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Methoden</label>
            <Select value={filterMethods} onValueChange={setFilterMethods}>
              <SelectTrigger className="bg-slate-50 border-slate-200 h-10 rounded-lg hover:bg-slate-100 transition-colors"><SelectValue placeholder="Alle Methoden" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Methoden</SelectItem>
                {uniqueMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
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
                    <img src={ex.image} alt={ex.name} className="w-full h-full object-cover" />
                  </div>
                  <CardHeader className="pb-2">
                    <CardTitle className="line-clamp-1">{ex.name}</CardTitle>
                    {ex.trainer && <p className="text-xs text-slate-500 flex items-center gap-1"><User className="w-3 h-3"/> von {ex.trainer}</p>}
                  </CardHeader>
                  <CardContent className="pb-4 flex-1">
                    <div className="flex flex-wrap gap-2">
                      {ex.goal && <Badge variant="secondary" className="flex items-center gap-1"><Target className="w-3 h-3"/> {ex.goal}</Badge>}
                      {ex.type && <Badge variant="outline" className="flex items-center gap-1"><Activity className="w-3 h-3"/> {ex.type}</Badge>}
                      {ex.players && <Badge variant="outline" className="flex items-center gap-1"><Users className="w-3 h-3"/> {ex.players} Spieler</Badge>}
                    </div>
                  </CardContent>
                </Card>
                <DialogContent className="max-w-5xl w-[95vw] md:w-[90vw] max-h-[90vh] flex flex-col p-0 overflow-hidden">
                  <div className="flex-1 overflow-y-auto">
                    <div id={`pdf-content-${ex.id}`} className="flex flex-col bg-white text-slate-900 p-6">
                      <DialogHeader className="pb-4 shrink-0 border-b border-slate-100 mb-6">
                        <DialogTitle className="text-2xl text-slate-900">{ex.name}</DialogTitle>
                        {ex.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {ex.trainer}</p>}
                      </DialogHeader>
                      <div className="space-y-8">
                        {/* Image */}
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex justify-center">
                          <img src={ex.image} alt={ex.name} className="max-w-full max-h-[400px] object-contain" />
                        </div>
                        
                        {/* Details Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          <DetailItem icon={<Target className="w-4 h-4" />} label="Trainingsziel" value={ex.goal} />
                          <DetailItem icon={<Activity className="w-4 h-4" />} label="Trainingstyp" value={ex.type} />
                          <DetailItem icon={<Users className="w-4 h-4" />} label="Spieleranzahl" value={ex.players} />
                          <DetailItem icon={<RefreshCcw className="w-4 h-4" />} label="Spielphase" value={ex.phase} />
                          <DetailItem icon={<Lightbulb className="w-4 h-4" />} label="Prinzip" value={ex.principle} />
                          <DetailItem icon={<Wrench className="w-4 h-4" />} label="Methoden" value={ex.methods} />
                        </div>

                        {/* Text Areas */}
                        <div className="space-y-6 pb-6">
                          {ex.procedure && (
                            <div className="space-y-2">
                              <h3 className="font-semibold text-lg flex items-center gap-2 text-slate-800"><ClipboardList className="w-5 h-5 text-slate-500"/> Ablauf</h3>
                              <div className="whitespace-pre-wrap p-4 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 leading-relaxed">
                                {ex.procedure}
                              </div>
                            </div>
                          )}
                          {ex.coaching && (
                            <div className="space-y-2">
                              <h3 className="font-semibold text-lg flex items-center gap-2 text-blue-800"><Megaphone className="w-5 h-5 text-blue-500"/> Coaching-Punkte</h3>
                              <div className="whitespace-pre-wrap p-4 rounded-lg border border-blue-200 bg-blue-50 text-slate-700 leading-relaxed">
                                {ex.coaching}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end">
                    <Button onClick={() => downloadPDF(ex.id, ex.name)} variant="outline" className="flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      Als PDF herunterladen
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              
              {/* Hidden PDF Export Container */}
              <div className="absolute left-[-9999px] top-[-9999px]">
                <div id={`pdf-export-${ex.id}`} className="bg-white text-slate-900 p-10 flex flex-col gap-8" style={{ width: '800px' }}>
                  <div className="border-b-2 border-slate-200 pb-4 flex justify-between items-end shrink-0">
                    <div>
                      <h1 className="text-3xl font-bold text-slate-900">{ex.name}</h1>
                      {ex.trainer && <p className="text-slate-500 mt-2 flex items-center gap-1"><User className="w-4 h-4"/> Trainer: {ex.trainer}</p>}
                    </div>
                    <div className="text-right text-slate-400 text-sm">
                      Trainings-App
                    </div>
                  </div>

                  <div className="flex gap-8 shrink-0">
                    {/* Image */}
                    <div className="w-1/2 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex justify-center items-center h-[300px]">
                      <img src={ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                    </div>
                    
                    {/* Details Grid */}
                    <div className="w-1/2 grid grid-cols-2 gap-4 content-start">
                      <DetailItem icon={<Target className="w-4 h-4" />} label="Trainingsziel" value={ex.goal} />
                      <DetailItem icon={<Activity className="w-4 h-4" />} label="Trainingstyp" value={ex.type} />
                      <DetailItem icon={<Users className="w-4 h-4" />} label="Spieleranzahl" value={ex.players} />
                      <DetailItem icon={<RefreshCcw className="w-4 h-4" />} label="Spielphase" value={ex.phase} />
                      <DetailItem icon={<Lightbulb className="w-4 h-4" />} label="Prinzip" value={ex.principle} />
                      <DetailItem icon={<Wrench className="w-4 h-4" />} label="Methoden" value={ex.methods} />
                    </div>
                  </div>

                  {/* Text Areas */}
                  <div className="flex gap-8">
                    {ex.procedure && (
                      <div className={`flex flex-col ${ex.coaching ? 'w-1/2' : 'w-full'}`}>
                        <h3 className="font-semibold text-lg flex items-center gap-2 text-slate-800 mb-3"><ClipboardList className="w-5 h-5 text-slate-500"/> Ablauf</h3>
                        <div className="whitespace-pre-wrap p-5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-sm leading-relaxed">
                          {ex.procedure}
                        </div>
                      </div>
                    )}
                    {ex.coaching && (
                      <div className={`flex flex-col ${ex.procedure ? 'w-1/2' : 'w-full'}`}>
                        <h3 className="font-semibold text-lg flex items-center gap-2 text-blue-800 mb-3"><Megaphone className="w-5 h-5 text-blue-500"/> Coaching-Punkte</h3>
                        <div className="whitespace-pre-wrap p-5 rounded-lg border border-blue-200 bg-blue-50 text-slate-700 text-sm leading-relaxed">
                          {ex.coaching}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <Button 
                variant="destructive" 
                size="icon" 
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-20 shadow-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setDeleteId(ex.id);
                }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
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
