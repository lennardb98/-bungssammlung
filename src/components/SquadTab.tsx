import React, { useState, useEffect } from "react";
import { 
  Users, 
  UserPlus, 
  Trash2, 
  Edit2, 
  Plus, 
  Check, 
  X, 
  AlertCircle, 
  Award, 
  Shield, 
  Activity, 
  UserCheck, 
  FileText,
  HelpCircle,
  TrendingUp,
  Import,
  Sparkles
} from "lucide-react";
import { subscribeToTeams, subscribeToUsers } from "@/lib/db";
import { Team, UserRole } from "@/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

export interface SquadMember {
  id: string;
  name: string;
  role: "player" | "coach";
  number?: string; // Shirt number
  position?: string; // e.g. "Torwart", "Abwehr", "Mittelfeld", "Sturm", "Cheftrainer", "Co-Trainer", "Fitnesstrainer", "Physio"
  notes?: string;
  status: "active" | "injured" | "inactive";
  teamId: string; // Selected team or 'allgemein'
  createdAt: number;
}

const POSITIONS = {
  player: ["Torwart", "Abwehr", "Mittelfeld", "Sturm", "Allrounder"],
  coach: ["Cheftrainer", "Co-Trainer", "Torwart-Trainer", "Athletiktrainer", "Physiotherapeut", "Betreuer", "Sportlicher Leiter"]
};

const POSITION_COLORS: Record<string, string> = {
  "Torwart": "bg-yellow-50 text-yellow-700 border-yellow-200",
  "Abwehr": "bg-blue-50 text-blue-700 border-blue-200",
  "Mittelfeld": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Sturm": "bg-rose-50 text-rose-700 border-rose-200",
  "Allrounder": "bg-slate-100 text-slate-700 border-slate-300",
  "Cheftrainer": "bg-purple-100 text-purple-800 border-purple-200 font-bold",
  "Co-Trainer": "bg-purple-50 text-purple-700 border-purple-200",
  "Torwart-Trainer": "bg-orange-50 text-orange-700 border-orange-200",
  "Athletiktrainer": "bg-teal-50 text-teal-700 border-teal-200",
  "Physiotherapeut": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Betreuer": "bg-amber-50 text-amber-700 border-amber-200"
};

export function SquadTab() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("allgemein");
  const [members, setMembers] = useState<SquadMember[]>([]);
  
  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState<"player" | "coach">("player");
  const [number, setNumber] = useState("");
  const [position, setPosition] = useState("Mittelfeld");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"active" | "injured" | "inactive">("active");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Delete confirmations
  const [isDeleteMemberModalOpen, setIsDeleteMemberModalOpen] = useState(false);
  const [memberToDeleteId, setMemberToDeleteId] = useState<string | null>(null);
  const [memberToDeleteName, setMemberToDeleteName] = useState<string>("");

  // Bulk Import State
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkRole, setBulkRole] = useState<"player" | "coach">("player");

  // Load Teams
  useEffect(() => {
    const unsub = subscribeToTeams((fetchedTeams) => {
      setTeams(fetchedTeams);
      if (fetchedTeams.length > 0 && selectedTeamId === "allgemein") {
        setSelectedTeamId(fetchedTeams[0].name); // Use team name since input templates use team names
      }
    });
    return unsub;
  }, []);

  // Sync position choice when role changes
  useEffect(() => {
    if (role === "player") {
      setPosition("Mittelfeld");
    } else {
      setPosition("Cheftrainer");
    }
  }, [role]);

  // Load Squad Members from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("squad_members");
    if (saved) {
      try {
        setMembers(JSON.parse(saved));
      } catch (err) {
        console.error("Fehler beim Laden der Kaderdaten", err);
      }
    } else {
      setMembers([]);
      localStorage.setItem("squad_members", JSON.stringify([]));
    }
  }, []);

  // Save roster helper
  const saveMembers = (updatedMembers: SquadMember[]) => {
    setMembers(updatedMembers);
    try {
      localStorage.setItem("squad_members", JSON.stringify(updatedMembers));
    } catch (e) {
      console.error("Could not write to localStorage", e);
    }
  };

  const handleCreateOrUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage("Bitte gib einen Namen ein.");
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);

    const memberData: SquadMember = {
      id: editingId || `squad-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: name.trim(),
      role,
      number: role === "player" ? number.trim() : undefined,
      position,
      notes: notes.trim(),
      status,
      teamId: selectedTeamId,
      createdAt: Date.now()
    };

    let updatedList: SquadMember[] = [];
    if (editingId) {
      updatedList = members.map(m => m.id === editingId ? { ...memberData, id: m.id, createdAt: m.createdAt } : m);
      setSuccessMessage(`${name} erfolgreich aktualisiert.`);
      setEditingId(null);
    } else {
      updatedList = [memberData, ...members];
      setSuccessMessage(`${name} erfolgreich hinzugefügt.`);
    }

    saveMembers(updatedList);
    
    // Reset Form
    setName("");
    setNumber("");
    setNotes("");
    setStatus("active");
  };

  const handleEdit = (m: SquadMember) => {
    setEditingId(m.id);
    setName(m.name);
    setRole(m.role);
    setNumber(m.number || "");
    setPosition(m.position || "Mittelfeld");
    setNotes(m.notes || "");
    setStatus(m.status);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleDelete = (id: string, memberName: string) => {
    setMemberToDeleteId(id);
    setMemberToDeleteName(memberName);
    setIsDeleteMemberModalOpen(true);
  };

  const confirmDeleteMember = () => {
    if (!memberToDeleteId) return;
    const filtered = members.filter(m => m.id !== memberToDeleteId);
    saveMembers(filtered);
    setSuccessMessage(`${memberToDeleteName} erfolgreich gelöscht.`);
    // If we were editing that member, reset editing state
    if (editingId === memberToDeleteId) {
      setEditingId(null);
      setName("");
      setNumber("");
      setNotes("");
    }
    setIsDeleteMemberModalOpen(false);
    setMemberToDeleteId(null);
    setMemberToDeleteName("");
  };

  // Bulk Import Processor
  const handleBulkImport = () => {
    if (!bulkText.trim()) {
      setErrorMessage("Bitte füge Text ein, um Spieler zu importieren.");
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);

    // split by comma or newline
    const lines = bulkText.split(/[,\n]+/);
    const newMembers: SquadMember[] = [];

    lines.forEach((line) => {
      const cleanLine = line.trim();
      if (!cleanLine) return;

      // Extract optional number in brackets e.g. "Lucas (10)" or "Kimmich (6)"
      let parsedName = cleanLine;
      let parsedNumber = "";

      const matchNum = cleanLine.match(/([^(]+)\s*\((\d+)\)/);
      if (matchNum) {
        parsedName = matchNum[1].trim();
        parsedNumber = matchNum[2].trim();
      }

      if (parsedName) {
        newMembers.push({
          id: `squad-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          name: parsedName,
          role: bulkRole,
          number: bulkRole === "player" ? parsedNumber || undefined : undefined,
          position: bulkRole === "player" ? "Mittelfeld" : "Cheftrainer",
          status: "active",
          teamId: selectedTeamId,
          createdAt: Date.now()
        });
      }
    });

    if (newMembers.length > 0) {
      const mergedList = [...newMembers, ...members];
      saveMembers(mergedList);
      setSuccessMessage(`${newMembers.length} Mitglieder erfolgreich importiert.`);
      setBulkText("");
      setIsBulkOpen(false);
    } else {
      setErrorMessage("Keine gültigen Namen gefunden.");
    }
  };

  const filteredMembers = members.filter(
    (m) => m.teamId === selectedTeamId || selectedTeamId === "allgemein" || !m.teamId
  );

  const players = filteredMembers.filter((m) => m.role === "player");
  const coaches = filteredMembers.filter((m) => m.role === "coach");

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header and overview */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-150 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-100 rounded-xl text-emerald-700">
              <Users className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold text-slate-950 tracking-tight">Kader- & Teamverwaltung</h2>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Verwalte deine Spieler, Trainer und Betreuer. Füge Details hinzu und markiere Ausfälle, um die Anwesenheiten in deinen Einheiten passgenau zu planen.
          </p>
        </div>

        {/* Team Filter / Switcher */}
        <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl shrink-0">
          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider pl-2.5">Team:</span>
          <select
            value={selectedTeamId}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="bg-white text-xs font-bold text-slate-800 border-none rounded-lg py-1.5 px-3 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="allgemein">Gesamter Kader (Alle)</option>
            {teams.map((t) => (
              <option key={t.id} value={t.name}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Form and Quick Import Column */}
        <div className="md:col-span-1 space-y-6">
          <Card className="border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600 shrink-0" />
                {editingId ? "Mitglied bearbeiten" : "Mitglied hinzufügen"}
              </CardTitle>
              <CardDescription className="text-[11px] leading-relaxed">
                Pflege die Stamm- oder Spieldaten deines Spielers oder Trainers ein.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleCreateOrUpdate} className="space-y-4">
                {/* Name */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Vollständiger Name</label>
                  <Input 
                    placeholder="z.B. Jude Bellingham" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="border-slate-200 rounded-xl h-10 text-xs"
                  />
                </div>

                {/* Role Switcher */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Rolle</label>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      className={`flex-1 text-xs py-1.5 rounded-lg font-bold transition-all ${role === "player" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                      onClick={() => setRole("player")}
                    >
                      🏃‍♂️ Spieler (Kader)
                    </button>
                    <button
                      type="button"
                      className={`flex-1 text-xs py-1.5 rounded-lg font-bold transition-all ${role === "coach" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                      onClick={() => setRole("coach")}
                    >
                      👔 Trainer / Staff
                    </button>
                  </div>
                </div>

                {/* Number & Position Row */}
                <div className="grid grid-cols-2 gap-3">
                  {role === "player" ? (
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Trikotnummer</label>
                      <Input 
                        placeholder="z.B. 10" 
                        type="number"
                        min="1"
                        max="99"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        className="border-slate-200 rounded-xl h-10 text-xs"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5 opacity-50">
                      <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Trikotnummer</label>
                      <Input 
                        disabled
                        placeholder="N/A" 
                        value=""
                        className="border-slate-100 rounded-xl h-10 text-xs bg-slate-50 cursor-not-allowed"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Position / Typ</label>
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    >
                      {POSITIONS[role].map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Status Selection */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value="active">🟢 Matchfit / Fit (Aktiv)</option>
                    <option value="injured">🔴 Verletzt (Ausfallzeit)</option>
                    <option value="inactive">🟡 Inaktiv / Pause (andere Gründe)</option>
                  </select>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-500">Interne Notizen (Spezialität, Verletzungstext)</label>
                  <Textarea 
                    placeholder="z.B. Schnell, bevorzugt rechten Fuß, oder 'Rückenprobleme'" 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="border-slate-200 rounded-xl min-h-[70px] text-xs p-2.5 leading-relaxed"
                  />
                </div>

                {/* Notifications Messages */}
                {errorMessage && (
                  <div className="p-3 bg-red-50 text-red-800 text-[11px] rounded-xl border border-red-150 font-medium flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" /> {errorMessage}
                  </div>
                )}
                {successMessage && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 text-[11px] rounded-xl border border-emerald-150 font-medium flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {successMessage}
                  </div>
                )}

                {/* Submit button */}
                <div className="flex gap-2 pt-2">
                  {editingId && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => {
                        setEditingId(null);
                        setName("");
                        setNumber("");
                        setNotes("");
                        setErrorMessage(null);
                        setSuccessMessage(null);
                      }}
                      className="border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs h-10 rounded-xl shrink-0 cursor-pointer"
                    >
                      Abbrechen
                    </Button>
                  )}
                  <Button 
                    type="submit"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                  >
                    {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {editingId ? "Änderungen speichern" : "Mitglied anlegen"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Quick Bulk Import Area */}
          <Card className="border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center justify-between cursor-pointer" onClick={() => setIsBulkOpen(!isBulkOpen)}>
                <span className="flex items-center gap-1.5"><Import className="w-4 h-4 text-emerald-600" /> Spieler-Schnellimport</span>
                <span className="text-[10px] text-slate-400 font-bold">{isBulkOpen ? "Schließen" : "Öffnen"}</span>
              </CardTitle>
            </CardHeader>
            {isBulkOpen && (
              <CardContent className="space-y-4 pt-0">
                <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                  Trage mehrere Namen durch Kommas oder Zeilenumbrüche getrennt ein. Optional kannst du Trikotnummern in Klammern anhängen, z.B. <code className="bg-slate-100 font-mono text-[9px] px-1 rounded text-emerald-600">Leon Goretzka (18)</code>.
                </p>
                <div className="flex bg-slate-50 p-1 rounded-lg text-slate-600 font-bold text-[10px] mb-2.5">
                  <button
                    type="button"
                    className={`flex-1 py-1 rounded-md ${bulkRole === "player" ? "bg-white text-slate-800 shadow-sm" : "hover:text-slate-800"}`}
                    onClick={() => setBulkRole("player")}
                  >
                    Als Spieler
                  </button>
                  <button
                    type="button"
                    className={`flex-1 py-1 rounded-md ${bulkRole === "coach" ? "bg-white text-slate-800 shadow-sm" : "hover:text-slate-800"}`}
                    onClick={() => setBulkRole("coach")}
                  >
                    Als Trainer/Staff
                  </button>
                </div>
                <Textarea
                  placeholder="Max Mustermann (1)&#10;Thomas Müller (25)&#10;Manuel Neuer (17)"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  className="border-slate-200 rounded-xl text-xs min-h-[90px] font-mono leading-tight"
                />
                <Button 
                  onClick={handleBulkImport}
                  className="w-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 font-black text-xs h-9 rounded-xl border border-transparent hover:border-emerald-150 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Ausführen ({selectedTeamId === "allgemein" ? "Allgemein" : selectedTeamId})
                </Button>
              </CardContent>
            )}
          </Card>
        </div>

        {/* Squad Views Area */}
        <div className="md:col-span-2 space-y-6">
          {/* Section: Players */}
          <Card className="border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-3 border-b border-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-500" /> Spieler-Kader ({players.length})
                  </CardTitle>
                  <CardDescription className="text-xs">Aktive Athleten, verletzte Ausfälle und Trainingsmitglieder.</CardDescription>
                </div>
                <Badge className="bg-emerald-50 hover:bg-emerald-50 text-emerald-700 rounded-full font-bold px-2.5 text-xs border border-emerald-150">
                  {players.filter(p => p.status === 'active').length} Matchfit
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {players.map((p) => {
                  let statusLabel = "Fit / Aktiv";
                  let statusBg = "bg-emerald-500";
                  if (p.status === "injured") { statusLabel = "Ausfallzeit / Verletzt"; statusBg = "bg-rose-500 animate-pulse"; }
                  else if (p.status === "inactive") { statusLabel = "Pausiert / Inaktiv"; statusBg = "bg-slate-400"; }

                  return (
                    <div 
                      key={p.id}
                      className="group border border-slate-150 rounded-2xl p-4 flex flex-col justify-between space-y-4 shadow-sm hover:border-slate-300 hover:shadow transition-all bg-white"
                    >
                      <div className="flex items-start gap-3">
                        {/* Avatar Badge with Initials and Player Shirt Number overlay */}
                        <div className="relative shrink-0 select-none">
                          <div className="w-11 h-11 rounded-full bg-emerald-55 text-emerald-800 font-black text-sm flex items-center justify-center border border-emerald-150 shadow-inner">
                            {p.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
                          </div>
                          {p.number && (
                            <span className="absolute -bottom-1 -right-1 bg-slate-900 text-white rounded-full text-[8px] font-black w-5 h-5 flex items-center justify-center border-2 border-white shadow-sm">
                              {p.number}
                            </span>
                          )}
                        </div>

                        {/* Player Basic Info */}
                        <div className="space-y-1 min-w-0">
                          <h4 className="font-bold text-slate-950 text-sm truncate leading-tight group-hover:text-emerald-700 transition-colors" title={p.name}>
                            {p.name}
                          </h4>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className={`text-[9px] uppercase font-bold py-0.5 px-1.5 border leading-none shrink-0 ${POSITION_COLORS[p.position || "Mittelfeld"] || "bg-slate-100"}`}>
                              {p.position || "Mittelfeld"}
                            </Badge>
                            
                            <span className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold leading-none">
                              <span className={`w-1.5 h-1.5 rounded-full ${statusBg}`} />
                              {statusLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Notes Section if exists */}
                      {p.notes ? (
                        <p className="text-[11px] leading-relaxed text-slate-500 italic bg-slate-50/50 p-2 rounded-xl border border-slate-50">
                          {p.notes}
                        </p>
                      ) : (
                        <div className="h-0.5" />
                      )}

                      {/* Row of actionable controls */}
                      <div className="flex items-center justify-between border-t border-slate-50 pt-3">
                        <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                          ID: {p.id.split("-").pop()?.substring(0, 3)}
                        </span>
                        
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                            onClick={() => handleEdit(p)}
                            title="Bearbeiten"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            onClick={() => handleDelete(p.id, p.name)}
                            title="Entfernen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {players.length === 0 && (
                  <div className="col-span-full py-12 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-150 flex flex-col items-center justify-center space-y-2">
                    <Users className="w-10 h-10 text-slate-300" />
                    <p className="text-xs text-slate-400 font-medium italic">Noch keine Spieler für dieses Team angelegt.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Section: Coaching Team */}
          <Card className="border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-3 border-b border-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-500" /> Trainer- & Coachingstaff ({coaches.length})
                  </CardTitle>
                  <CardDescription className="text-xs">Cheftrainer, Partner, Experten und das medizinische Personal.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {coaches.map((c) => {
                  return (
                    <div 
                      key={c.id}
                      className="group border border-slate-150 rounded-2xl p-4 flex flex-col justify-between space-y-3.5 shadow-sm hover:border-slate-300 hover:shadow transition-all bg-white"
                    >
                      <div className="flex items-start gap-3">
                        {/* Avatar */}
                        <div className="w-11 h-11 rounded-full bg-indigo-55 text-indigo-800 font-black text-sm flex items-center justify-center border border-indigo-150 shadow-inner shrink-0 select-none">
                          {c.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
                        </div>

                        {/* Info details */}
                        <div className="space-y-1 min-w-0">
                          <h4 className="font-bold text-slate-950 text-sm truncate leading-tight group-hover:text-indigo-700 transition-colors" title={c.name}>
                            {c.name}
                          </h4>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className={`text-[9px] uppercase font-black py-0.5 px-1.5 leading-none bg-indigo-55 text-indigo-800 border-indigo-200`}>
                              {c.position || "Staff"}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {/* Staff notes */}
                      {c.notes ? (
                        <p className="text-[11px] leading-relaxed text-slate-500 italic bg-purple-50/10 p-2 border border-slate-100 rounded-xl">
                          {c.notes}
                        </p>
                      ) : (
                        <div className="h-0.5" />
                      )}

                      {/* Controls row */}
                      <div className="flex items-center justify-between border-t border-slate-50 pt-3">
                        <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                          Mitarbeiter
                        </span>
                        
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            onClick={() => handleEdit(c)}
                            title="Bearbeiten"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            onClick={() => handleDelete(c.id, c.name)}
                            title="Entfernen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {coaches.length === 0 && (
                  <div className="col-span-full py-12 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-150 flex flex-col items-center justify-center space-y-2">
                    <Shield className="w-10 h-10 text-slate-300" />
                    <p className="text-xs text-slate-400 font-medium italic">Noch keine Coaches oder Betreuer eingetragen.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {/* DELETE MEMBER DIALOG MODAL */}
      <Dialog open={isDeleteMemberModalOpen} onOpenChange={setIsDeleteMemberModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Trash2 className="text-red-500 w-5 h-5 shrink-0" />
              Mitglied entfernen?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Möchtest du <strong className="text-slate-800">{memberToDeleteName}</strong> wirklich aus dem Kader entfernen?
            </p>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                onClick={() => setIsDeleteMemberModalOpen(false)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                onClick={confirmDeleteMember}
                className="bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
              >
                Löschen
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
