import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToUsers, subscribeToInvitations, createInvitation, saveUserProfile, deleteUserProfile, deleteInvitation, createUserWithAuthAndProfile, subscribeToTeams } from "@/lib/db";
import { UserProfile, Invitation, UserRole, Team } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Users, Mail, Shield, CheckCircle, Clock, Trash2, ChevronDown, Check, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ClubBrandingManager } from "./ClubBrandingManager";

const ROLE_LABELS: Record<string, string> = {
  superuser: "Superuser",
  admin: "Admin",
  vereinsadmin: "Vereinsadmin",
  cheftrainer: "Cheftrainer",
  trainer: "Trainer",
  neuanmeldung: "Neuanmeldung"
};

interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}

function MultiSelectDropdown({ label, options, selected, onChange, placeholder = "Auswählen..." }: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (val: string) => {
    const isAlreadySelected = selected.includes(val);
    const updated = isAlreadySelected
      ? selected.filter(x => x !== val)
      : [...selected, val];
    onChange(updated);
  };

  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(options.map(o => o.value));
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <div className="relative inline-block w-full text-left" ref={containerRef}>
      <div>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
        >
          <span className="truncate">
            {selected.length === 0
              ? placeholder
              : selected.length === options.length
              ? "Alle"
              : `${selected.length} ausg.`}
          </span>
          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>
      </div>

      {isOpen && (
        <div className="absolute left-0 top-10 z-50 mt-1 w-56 max-h-60 overflow-y-auto rounded-md border border-slate-200 bg-white p-1 shadow-lg ring-1 ring-black ring-opacity-5">
          <div className="flex items-center justify-between border-b border-slate-100 p-1.5 mb-1 text-[10px] text-slate-400 font-bold uppercase">
            <span className="truncate max-w-[120px]">{label}</span>
            <div className="flex gap-2">
              <button 
                type="button" 
                onClick={handleSelectAll} 
                className="text-emerald-600 hover:text-emerald-700 font-extrabold cursor-pointer hover:underline"
              >
                Alle
              </button>
              <button 
                type="button" 
                onClick={handleClearAll} 
                className="text-slate-500 hover:text-slate-600 font-extrabold cursor-pointer hover:underline"
              >
                Keine
              </button>
            </div>
          </div>
          <div className="space-y-0.5">
            {options.map((option) => {
              const isSelected = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => toggleOption(option.value)}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-all text-left font-medium cursor-pointer"
                >
                  <span className="truncate pr-2">{option.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
            {options.length === 0 && (
              <div className="px-2 py-3 text-center text-xs text-slate-400 italic">
                Keine Optionen
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function UserManagement() {
  const { isSuperuser, isAdmin, user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("trainer");
  
  // States for direct creation
  const [createDirectly, setCreateDirectly] = useState(true);
  const [invitePassword, setInvitePassword] = useState("Start2026!");
  const [inviteName, setInviteName] = useState("");
  const [inviteTeam, setInviteTeam] = useState("");
  const [inviteVerein, setInviteVerein] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Custom dialog confirmations
  const [isDeleteUserModalOpen, setIsDeleteUserModalOpen] = useState(false);
  const [userToDeleteUid, setUserToDeleteUid] = useState<string | null>(null);
  const [userToDeleteEmail, setUserToDeleteEmail] = useState("");

  const [isDeleteInvitationModalOpen, setIsDeleteInvitationModalOpen] = useState(false);
  const [invitationToDeleteId, setInvitationToDeleteId] = useState<string | null>(null);
  const [invitationToDeleteEmail, setInvitationToDeleteEmail] = useState("");

  // States for Editing User Profile
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("trainer");
  const [editTeam, setEditTeam] = useState("");
  const [editVerein, setEditVerein] = useState("");
  const [editLicense, setEditLicense] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSpecialization, setEditSpecialization] = useState("");
  const [editNotes, setEditNotes] = useState("");

  useEffect(() => {
    if (editingUser) {
      setEditDisplayName(editingUser.displayName || "");
      setEditEmail(editingUser.email || "");
      setEditRole(editingUser.role || "trainer");
      setEditTeam(editingUser.team || "");
      setEditVerein(editingUser.verein || "");
      setEditLicense(editingUser.license || "");
      setEditPhone(editingUser.phone || "");
      setEditSpecialization(editingUser.specialization || "");
      setEditNotes(editingUser.notes || "");
    }
  }, [editingUser]);

  const handleSaveEditedProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const trimmedTeam = editTeam.trim();
      const currentSessionTeams = editingUser.visibleSessionTeams || [];
      const currentPeriodTeams = editingUser.visiblePeriodizationTeams || [];
      
      const newSessionTeams = trimmedTeam && !currentSessionTeams.includes(trimmedTeam)
        ? [...currentSessionTeams, trimmedTeam]
        : currentSessionTeams;
      const newPeriodTeams = trimmedTeam && !currentPeriodTeams.includes(trimmedTeam)
        ? [...currentPeriodTeams, trimmedTeam]
        : currentPeriodTeams;

      await saveUserProfile({
        ...editingUser,
        displayName: editDisplayName.trim(),
        email: editEmail.trim(),
        role: editRole,
        team: trimmedTeam || undefined,
        verein: editVerein.trim() || undefined,
        visibleSessionTeams: newSessionTeams,
        visiblePeriodizationTeams: newPeriodTeams,
        license: editLicense.trim(),
        phone: editPhone.trim(),
        specialization: editSpecialization.trim(),
        notes: editNotes.trim(),
      });
      setEditingUser(null);
    } catch (err: any) {
      console.error(err);
      alert("Fehler beim Speichern des Profils: " + (err.message || "Unbekannter Fehler"));
    }
  };

  // Default inviteRole to 'trainer' for standard admins who can't create admins
  useEffect(() => {
    if (!isSuperuser) {
      setInviteRole("trainer");
    }
  }, [isSuperuser]);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubUsers = subscribeToUsers(setUsers);
    const unsubInvites = subscribeToInvitations(setInvitations);
    const unsubTeams = subscribeToTeams(setTeams);
    return () => {
      unsubUsers();
      unsubInvites();
      unsubTeams();
    };
  }, [isAdmin]);

  const handleInvite = async () => {
    if (!inviteEmail || !currentUser) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      if (createDirectly) {
        if (!invitePassword || invitePassword.length < 6) {
          throw new Error("Das Passwort muss mindestens 6 Zeichen lang sein.");
        }
        await createUserWithAuthAndProfile(
          inviteEmail.trim(),
          invitePassword,
          inviteRole,
          inviteName.trim(),
          inviteTeam.trim() || undefined,
          inviteVerein.trim() || undefined
        );
        setStatusMessage({
          type: "success",
          text: `Nutzer ${inviteEmail} wurde erfolgreich angelegt! Passwort: ${invitePassword}`
        });
        // Reset fields
        setInviteEmail("");
        setInviteName("");
        setInviteTeam("");
        setInviteVerein("");
        setInvitePassword("Start2026!");
      } else {
        await createInvitation({
          email: inviteEmail.trim(),
          role: inviteRole,
          invitedBy: currentUser.uid
        });
        setStatusMessage({
          type: "success",
          text: `Einladung für ${inviteEmail} wurde erfolgreich erstellt!`
        });
        setInviteEmail("");
      }
    } catch (err: any) {
      console.error(err);
      let errorMsg = err.message || "Fehler beim Erstellen.";
      if (err.code === 'auth/email-already-in-use') {
        errorMsg = "Diese E-Mail-Adresse existiert bereits in Firebase Authentication.";
      } else if (err.code === 'auth/invalid-email') {
        errorMsg = "Ungültige E-Mail-Adresse.";
      } else if (err.code === 'auth/weak-password') {
        errorMsg = "Das Passwort muss mindestens 6 Zeichen lang sein.";
      } else if (err.code === 'auth/operation-not-allowed') {
        errorMsg = "Registrierung fehlgeschlagen: Die Methode 'E-Mail/Passwort' ist nicht in der Firebase Console unter Authentication -> Sign-in Method aktiviert. Bitte aktiviere sie dort.";
      }
      setStatusMessage({
        type: "error",
        text: errorMsg
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateExerciseCreators = async (targetUser: UserProfile, creatorUids: string[]) => {
    await saveUserProfile({
      ...targetUser,
      visibleExerciseCreators: creatorUids
    });
  };

  const handleUpdateSessionCreators = async (targetUser: UserProfile, creatorUids: string[]) => {
    await saveUserProfile({
      ...targetUser,
      visibleSessionCreators: creatorUids
    });
  };

  const handleUpdateSessionTeams = async (targetUser: UserProfile, teamNames: string[]) => {
    await saveUserProfile({
      ...targetUser,
      visibleSessionTeams: teamNames
    });
  };

  const handleUpdatePeriodizationCreators = async (targetUser: UserProfile, creatorUids: string[]) => {
    await saveUserProfile({
      ...targetUser,
      visiblePeriodizationCreators: creatorUids
    });
  };

  const handleUpdatePeriodizationTeams = async (targetUser: UserProfile, teamNames: string[]) => {
    await saveUserProfile({
      ...targetUser,
      visiblePeriodizationTeams: teamNames
    });
  };

  const toggleSeeAll = async (targetUser: UserProfile, type: 'exercises' | 'sessions' | 'periodizations') => {
    const update = type === 'exercises' 
      ? { canSeeAllExercises: !targetUser.canSeeAllExercises }
      : type === 'sessions'
      ? { canSeeAllSessions: !targetUser.canSeeAllSessions }
      : { canSeeAllPeriodizations: !targetUser.canSeeAllPeriodizations };
    
    await saveUserProfile({
      ...targetUser,
      ...update
    });
  };

  const handleDeleteUser = (uid: string, email: string) => {
    if (uid === currentUser?.uid) {
      alert("Du kannst dich nicht selbst löschen.");
      return;
    }
    setUserToDeleteUid(uid);
    setUserToDeleteEmail(email);
    setIsDeleteUserModalOpen(true);
  };

  const confirmDeleteUser = async () => {
    if (!userToDeleteUid) return;
    try {
      await deleteUserProfile(userToDeleteUid);
      setIsDeleteUserModalOpen(false);
      setUserToDeleteUid(null);
      setUserToDeleteEmail("");
    } catch (err) {
      console.error("Error deleting user:", err);
    }
  };

  const handleDeleteInvitation = (id: string, email: string) => {
    setInvitationToDeleteId(id);
    setInvitationToDeleteEmail(email);
    setIsDeleteInvitationModalOpen(true);
  };

  const confirmDeleteInvitation = async () => {
    if (!invitationToDeleteId) return;
    try {
      await deleteInvitation(invitationToDeleteId);
      setIsDeleteInvitationModalOpen(false);
      setInvitationToDeleteId(null);
      setInvitationToDeleteEmail("");
    } catch (err) {
      console.error("Error deleting invitation:", err);
    }
  };

  if (!isAdmin) return null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className={`grid grid-cols-1 ${isSuperuser ? "md:grid-cols-3" : ""} gap-6`}>
        {isSuperuser && (
          <Card className="md:col-span-1 border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-slate-900 font-bold">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                Nutzer verwalten
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Toggle Mode */}
              <div className="flex bg-slate-100 p-1 rounded-lg">
                <button 
                  type="button"
                  className={`flex-1 text-xs py-1.5 rounded-md font-bold transition-all ${createDirectly ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
                  onClick={() => { setCreateDirectly(true); setStatusMessage(null); }}
                >
                  Direkt erstellen
                </button>
                <button 
                  type="button"
                  className={`flex-1 text-xs py-1.5 rounded-md font-bold transition-all ${!createDirectly ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
                  onClick={() => { setCreateDirectly(false); setStatusMessage(null); }}
                >
                  Nur einladen
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">E-Mail Adresse</label>
                <Input 
                  type="email"
                  placeholder="trainer@beispiel.de" 
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>

              {createDirectly && (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Name / Anzeigename</label>
                    <Input 
                      type="text"
                      placeholder="z.B. Max Mustermann" 
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Mannschaft / Team</label>
                      <Input 
                        type="text"
                        placeholder="z.B. U19, 1. Herren" 
                        value={inviteTeam}
                        onChange={(e) => setInviteTeam(e.target.value)}
                        list="teams-datalist"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Verein</label>
                      <Input 
                        type="text"
                        placeholder="z.B. FC Musterverein" 
                        value={inviteVerein}
                        onChange={(e) => setInviteVerein(e.target.value)}
                      />
                    </div>
                  </div>
                  <datalist id="teams-datalist">
                    {teams.map(t => (
                      <option key={t.id} value={t.name} />
                    ))}
                  </datalist>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Passwort</label>
                    <Input 
                      type="text"
                      placeholder="Min. 6 Zeichen" 
                      value={invitePassword}
                      onChange={(e) => setInvitePassword(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Rolle</label>
                <Select value={inviteRole} onValueChange={(v: UserRole) => setInviteRole(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isSuperuser && <SelectItem value="admin">Admin (Vollzugriff)</SelectItem>}
                    <SelectItem value="vereinsadmin">Vereinsadmin (Vollzugriff)</SelectItem>
                    <SelectItem value="cheftrainer">Cheftrainer (Vollzugriff)</SelectItem>
                    <SelectItem value="trainer">Trainer (Eingeschränkt)</SelectItem>
                    <SelectItem value="neuanmeldung">Neuanmeldung (Ausstehend)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {statusMessage && (
                <div className={`p-3 rounded-lg text-xs font-medium border ${
                  statusMessage.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}>
                  {statusMessage.text}
                </div>
              )}

              <Button 
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all" 
                onClick={handleInvite}
                disabled={isSubmitting || !inviteEmail}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Verarbeite...
                  </span>
                ) : createDirectly ? (
                  "Nutzer direkt erstellen"
                ) : (
                  "Einladung senden"
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className={isSuperuser ? "md:col-span-2" : "md:col-span-3"}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-500" />
              Aktive Nutzer & Rechte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Nutzer</TableHead>
                  <TableHead className="w-[110px]">Rolle</TableHead>
                  <TableHead className="w-[150px]">Zuletzt angemeldet</TableHead>
                  <TableHead className="w-[180px]">Übungen (Sichtbarkeit)</TableHead>
                  <TableHead className="w-[220px]">Einheiten (Sichtbarkeit)</TableHead>
                  <TableHead className="w-[220px]">Periodisierungen (Sichtbarkeit)</TableHead>
                  <TableHead className="text-right w-[80px]">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.uid}>
                    <TableCell className="align-top py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-slate-900">{u.displayName || "Unbekannt"}</span>
                        <span className="text-xs text-slate-500 truncate max-w-[170px]">{u.email}</span>
                        {u.verein && (
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 max-w-fit px-1.5 py-0.5 mt-1 rounded font-bold border border-emerald-100/80">
                            Verein: {u.verein}
                          </span>
                        )}
                        {u.team && (
                          <span className="text-[10px] text-blue-700 bg-blue-50 max-w-fit px-1.5 py-0.5 mt-1 rounded font-bold border border-blue-200">
                            ⚽ Mannschaft: {u.team}
                          </span>
                        )}
                        {u.license && (
                          <span className="text-[10px] text-emerald-805 bg-emerald-50/50 max-w-fit px-1.5 py-0.5 mt-1 rounded font-bold border border-emerald-100">
                            {u.license}
                          </span>
                        )}
                        {u.phone && (
                          <span className="text-[10px] text-slate-500 mt-1">
                            📞 {u.phone}
                          </span>
                        )}
                        {u.specialization && (
                          <span className="text-[10px] text-slate-500 italic mt-0.5">
                            Fokus: {u.specialization}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="align-top py-4">
                      {!isSuperuser || u.role === 'superuser' || u.uid === currentUser?.uid ? (
                        <Badge variant="default" className="bg-slate-200 text-slate-700 hover:bg-slate-200">
                          {ROLE_LABELS[u.role] || u.role}
                        </Badge>
                      ) : (
                        <Select
                          value={u.role}
                          onValueChange={async (newRole: UserRole) => {
                            await saveUserProfile({
                              ...u,
                              role: newRole
                            });
                          }}
                        >
                          <SelectTrigger className="w-[125px] h-8 text-xs font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="vereinsadmin">Vereinsadmin</SelectItem>
                            <SelectItem value="cheftrainer">Cheftrainer</SelectItem>
                            <SelectItem value="trainer">Trainer</SelectItem>
                            <SelectItem value="neuanmeldung">Neuanmeldung</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell className="align-top py-4">
                      {u.lastLogin ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-slate-700 font-semibold text-xs">
                            {new Date(u.lastLogin).toLocaleDateString('de-DE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric'
                            })}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(u.lastLogin).toLocaleTimeString('de-DE', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })} Uhr
                          </span>
                        </div>
                      ) : u.createdAt ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-slate-500 font-medium text-xs">
                            {new Date(u.createdAt).toLocaleDateString('de-DE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric'
                            })}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(u.createdAt).toLocaleTimeString('de-DE', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })} Uhr
                          </span>
                          <span className="text-[9px] text-amber-600 bg-amber-50 px-1 py-0.5 rounded max-w-fit font-bold border border-amber-100">
                            Registriert
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-xs">Nie</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top py-4">
                      {u.role === 'superuser' || u.role === 'admin' || u.role === 'vereinsadmin' || u.role === 'cheftrainer' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Vollzugriff
                        </Badge>
                      ) : u.role === 'neuanmeldung' ? (
                        <span className="text-xs text-slate-400 italic">Ausstehend</span>
                      ) : (
                        <div className="space-y-2 max-w-[180px]">
                          <div>
                            <Badge 
                              variant={u.canSeeAllExercises ? "default" : "outline"}
                              className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.canSeeAllExercises ? 'bg-blue-600 hover:bg-blue-700 font-bold border-transparent text-white' : 'text-slate-500 hover:text-slate-900 border-slate-200'}`}
                              onClick={() => toggleSeeAll(u, 'exercises')}
                            >
                              {u.canSeeAllExercises ? "Alle Übungen" : "Gewählte Übungen"}
                            </Badge>
                          </div>
                          {!u.canSeeAllExercises && (
                            <MultiSelectDropdown
                              label="Übungen von Erstellern sehen"
                              placeholder="Ersteller wählen..."
                              options={users.filter(other => other.uid !== u.uid).map(other => ({
                                value: other.uid,
                                label: other.displayName || other.email.split('@')[0]
                              }))}
                              selected={u.visibleExerciseCreators || u.visibleTrainers || []}
                              onChange={(nextVal) => handleUpdateExerciseCreators(u, nextVal)}
                            />
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="align-top py-4">
                      {u.role === 'superuser' || u.role === 'admin' || u.role === 'vereinsadmin' || u.role === 'cheftrainer' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Vollzugriff
                        </Badge>
                      ) : u.role === 'neuanmeldung' ? (
                        <span className="text-xs text-slate-400 italic">Ausstehend</span>
                      ) : (
                        <div className="space-y-3 max-w-[280px]">
                          <div>
                            <Badge 
                              variant={u.canSeeAllSessions ? "default" : "outline"}
                              className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.canSeeAllSessions ? 'bg-purple-600 hover:bg-purple-700 font-bold border-transparent text-white' : 'text-slate-500 hover:text-slate-900 border-slate-200'}`}
                              onClick={() => toggleSeeAll(u, 'sessions')}
                            >
                              {u.canSeeAllSessions ? "Alle Einheiten" : "Gewählte Einheiten"}
                            </Badge>
                          </div>
                          {!u.canSeeAllSessions && (
                            <div className="space-y-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                              <div className="space-y-1">
                                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block">Von Erstellern:</span>
                                <MultiSelectDropdown
                                  label="Einheiten von Erstellern sehen"
                                  placeholder="Ersteller wählen..."
                                  options={users.filter(other => other.uid !== u.uid).map(other => ({
                                    value: other.uid,
                                    label: other.displayName || other.email.split('@')[0]
                                  }))}
                                  selected={u.visibleSessionCreators || u.visibleTrainers || []}
                                  onChange={(nextVal) => handleUpdateSessionCreators(u, nextVal)}
                                />
                              </div>
                              <div className="space-y-1">
                                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block">Für Mannschaften:</span>
                                <MultiSelectDropdown
                                  label="Mannschaften (Teams) sehen"
                                  placeholder="Mannschaft wählen..."
                                  options={teams.map(t => ({
                                    value: t.name,
                                    label: t.name
                                  }))}
                                  selected={u.visibleSessionTeams || []}
                                  onChange={(nextVal) => handleUpdateSessionTeams(u, nextVal)}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="align-top py-4">
                      {u.role === 'superuser' || u.role === 'admin' || u.role === 'vereinsadmin' || u.role === 'cheftrainer' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Vollzugriff
                        </Badge>
                      ) : u.role === 'neuanmeldung' ? (
                        <span className="text-xs text-slate-400 italic">Ausstehend</span>
                      ) : (
                        <div className="space-y-3 max-w-[280px]">
                          <div>
                            <Badge 
                              variant={u.canSeeAllPeriodizations ? "default" : "outline"}
                              className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.canSeeAllPeriodizations ? 'bg-emerald-600 hover:bg-emerald-700 font-bold border-transparent text-white' : 'text-slate-500 hover:text-slate-900 border-slate-200'}`}
                              onClick={() => toggleSeeAll(u, 'periodizations')}
                            >
                              {u.canSeeAllPeriodizations ? "Alle Pläne" : "Gewählte Pläne"}
                            </Badge>
                          </div>
                          {!u.canSeeAllPeriodizations && (
                            <div className="space-y-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                              <div className="space-y-1">
                                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block">Von Erstellern:</span>
                                <MultiSelectDropdown
                                  label="Pläne von Erstellern sehen"
                                  placeholder="Ersteller wählen..."
                                  options={users.filter(other => other.uid !== u.uid).map(other => ({
                                    value: other.uid,
                                    label: other.displayName || other.email.split('@')[0]
                                  }))}
                                  selected={u.visiblePeriodizationCreators || u.visibleTrainers || []}
                                  onChange={(nextVal) => handleUpdatePeriodizationCreators(u, nextVal)}
                                />
                              </div>
                              <div className="space-y-1">
                                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block">Für Mannschaften:</span>
                                <MultiSelectDropdown
                                  label="Mannschaften (Teams) sehen"
                                  placeholder="Mannschaft wählen..."
                                  options={teams.map(t => ({
                                    value: t.name,
                                    label: t.name
                                  }))}
                                  selected={u.visiblePeriodizationTeams || []}
                                  onChange={(nextVal) => handleUpdatePeriodizationTeams(u, nextVal)}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right align-top py-4">
                      <div className="flex items-center justify-end gap-1">
                        {isSuperuser && u.role !== 'superuser' && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-slate-500 hover:text-emerald-600 hover:bg-slate-50"
                            onClick={() => setEditingUser(u)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        )}
                        {isSuperuser && u.role !== 'superuser' && u.uid !== currentUser?.uid && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-red-500 hover:text-red-600 hover:bg-red-50"
                            onClick={() => handleDeleteUser(u.uid, u.email)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Vereins-Branding & Hintergrundbild für Landingpage */}
      {(isSuperuser || isAdmin) && (
        <ClubBrandingManager users={users} teams={teams} />
      )}

      {isSuperuser && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-emerald-500" />
              Offene Einladungen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-Mail</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Datum</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>{inv.email}</TableCell>
                    <TableCell><Badge variant="outline">{inv.role}</Badge></TableCell>
                    <TableCell>
                      {inv.status === 'pending' ? (
                        <span className="flex items-center gap-1 text-amber-600 text-sm"><Clock className="w-3 h-3" /> Ausstehend</span>
                      ) : (
                        <span className="flex items-center gap-1 text-emerald-600 text-sm"><CheckCircle className="w-3 h-3" /> Akzeptiert</span>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-500 text-sm">
                      {new Date(inv.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-red-500 hover:text-red-650 hover:bg-red-55"
                        onClick={() => handleDeleteInvitation(inv.id, inv.email)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {invitations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-slate-500">Keine offenen Einladungen</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Edit Profile Modal/Dialog */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
          <Card className="w-full max-w-lg border-slate-200 shadow-2xl bg-white max-h-[90vh] overflow-y-auto m-4">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="flex items-center gap-2 text-slate-900 font-bold text-lg">
                <Pencil className="w-5 h-5 text-emerald-600" />
                Trainer-Profil bearbeiten
              </CardTitle>
              <p className="text-xs text-slate-500">
                Ändere den Namen, die E-Mail-Adresse, Kontaktdaten oder die Lizenz dieses Trainers.
              </p>
            </CardHeader>
            <form onSubmit={handleSaveEditedProfile}>
              <CardContent className="space-y-4 pt-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Name / Trainerrame</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. Trainer Müller"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">E-Mail-Adresse</label>
                    <Input
                      type="email"
                      className="text-xs"
                      placeholder="z.B. trainer@verein.de"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">System-Rolle</label>
                    <Select value={editRole} onValueChange={(v: UserRole) => setEditRole(v)}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="superuser">Superuser (Vollzugriff + Systemadmin)</SelectItem>
                        <SelectItem value="admin">Admin (Vollzugriff)</SelectItem>
                        <SelectItem value="vereinsadmin">Vereinsadmin (Vollzugriff)</SelectItem>
                        <SelectItem value="cheftrainer">Cheftrainer (Vollzugriff auf Übungen & Einheiten)</SelectItem>
                        <SelectItem value="trainer">Trainer (Eingeschränkte Sichtbarkeit)</SelectItem>
                        <SelectItem value="neuanmeldung">Neuanmeldung (Ausstehende Freischaltung)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Haupt-Mannschaft / Team</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. U19, U17, 1. Herren"
                      value={editTeam}
                      onChange={(e) => setEditTeam(e.target.value)}
                      list="edit-teams-datalist"
                    />
                    <datalist id="edit-teams-datalist">
                      {teams.map(t => (
                        <option key={t.id} value={t.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Verein</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. FC Musterverein"
                      value={editVerein}
                      onChange={(e) => setEditVerein(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Trainer-Lizenz</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. UEFA-A, B-Lizenz"
                      value={editLicense}
                      onChange={(e) => setEditLicense(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Mobil / WhatsApp</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. +49 170 123456"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Spezialisierung / Fokus</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. Taktik, Fitness, Torwart, Jugend"
                      value={editSpecialization}
                      onChange={(e) => setEditSpecialization(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Spezielle Notizen / Qualifikationen</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. Verantwortlich für U19, Zusatzkurse..."
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-4 bg-slate-50 rounded-b-lg">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                  className="font-semibold text-xs h-9 cursor-pointer"
                >
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 cursor-pointer"
                >
                  Speichern
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* DELETE USER PROMPT */}
      <Dialog open={isDeleteUserModalOpen} onOpenChange={setIsDeleteUserModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Trash2 className="text-red-500 w-5 h-5 shrink-0" />
              Nutzer wirklich löschen?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Möchtest du den Nutzer <strong className="text-slate-800">{userToDeleteEmail}</strong> wirklich löschen? Er verliert sofort den Zugriff auf die App.
            </p>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                onClick={() => setIsDeleteUserModalOpen(false)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                onClick={confirmDeleteUser}
                className="bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
              >
                Löschen
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE INVITATION PROMPT */}
      <Dialog open={isDeleteInvitationModalOpen} onOpenChange={setIsDeleteInvitationModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Trash2 className="text-red-500 w-5 h-5 shrink-0" />
              Einladung löschen?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Möchtest du die Einladung für <strong className="text-slate-800">{invitationToDeleteEmail}</strong> wirklich löschen?
            </p>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                onClick={() => setIsDeleteInvitationModalOpen(false)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                onClick={confirmDeleteInvitation}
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
