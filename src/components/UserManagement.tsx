import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToUsers, subscribeToInvitations, createInvitation, saveUserProfile, deleteUserProfile, deleteInvitation, createUserWithAuthAndProfile, subscribeToAllTeams, subscribeToClubs, saveClub, savePlan } from "@/lib/db";
import { UserProfile, Invitation, UserRole, Team, Club } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Users, Mail, Shield, CheckCircle, Clock, Trash2, ChevronDown, Check, Pencil, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ClubBrandingManager } from "./ClubBrandingManager";
import { MultiSelectDropdown } from "./MultiSelectDropdown";
import { ClubsCard } from "./ClubsCard";
import { ClubMoveDialog } from "./ClubMoveDialog";
import { ClubSelect, NEW_CLUB, newClubFrom } from "./ClubSelect";
import { ExerciseReleaseCard } from "./ExerciseReleaseCard";
import { PageHeader } from "./PageHeader";
import { PlansCard } from "./PlansCard";
import { soloSetup } from "../lib/plans";
import { inSameClub } from "../lib/clubs";
import { useBackToClose } from "../lib/backToClose";
import { OldAccountCard } from "./OldAccountCard";
import { PictureCleanupCard } from "./PictureCleanupCard";
import { TeamNameCheckCard } from "./TeamNameCheckCard";
import { setTrainerKaderTeams } from "@/lib/teamKaderStore";
import { RolePermissionsManager } from "./RolePermissionsManager";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

const ROLE_LABELS: Record<string, string> = {
  superuser: "Superuser",
  admin: "Admin",
  vereinsadmin: "Vereinsadmin",
  cheftrainer: "Cheftrainer",
  trainer: "Trainer",
  standard_abo: "Standard-Abo",
  neuanmeldung: "Neuanmeldung"
};

const VIEWS = { users: "Nutzer und Abos", exercises: "Übungen freigeben", rights: "Vereinsrechte" } as const;

export function UserManagement() {
  const [view, setView] = useState<keyof typeof VIEWS>("users");
  const [showCreate, setShowCreate] = useState(false);
  const [movingUser, setMovingUser] = useState<UserProfile | null>(null);
  const { isSuperuser, isAdmin, user: currentUser, profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  // Erst nach der Zuordnung hat jeder Trainer einen festen Verein, vorher gibt es nur den eingetippten Namen
  const clubsAssigned = users.some((u) => u.clubId);
  const clubName = (clubId?: string) => clubs.find((c) => c.id === clubId)?.name || clubId || "";
  const clubLabels = Object.fromEntries(clubs.map((c) => [c.id, c.name]));
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("trainer");
  
  // States for direct creation
  const [createDirectly, setCreateDirectly] = useState(true);
  const [invitePassword, setInvitePassword] = useState("Start2026!");
  const [inviteName, setInviteName] = useState("");
  const [inviteTeam, setInviteTeam] = useState("");
  const [inviteVerein, setInviteVerein] = useState("");
  const [inviteClubChoice, setInviteClubChoice] = useState("");
  const [inviteNewClub, setInviteNewClub] = useState("");
  const [invitePlan, setInvitePlan] = useState<"" | "planung" | "komplett">("");
  const inviteClub = clubsAssigned ? inviteClubChoice || profile?.clubId || "" : "";
  /** Gewählter Verein mit Name. Ein neuer Verein wird dabei angelegt. */
  const resolveInviteClub = async (): Promise<Club | null> => {
    if (inviteClub !== NEW_CLUB) return inviteClub ? { id: inviteClub, name: clubName(inviteClub) } : null;
    const { club, error } = newClubFrom(inviteNewClub, clubs);
    if (!club) throw new Error(error || "Bitte gib den Namen des neuen Vereins ein.");
    await saveClub(club);
    setInviteClubChoice(club.id);
    setInviteNewClub("");
    return club;
  };
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Custom dialog confirmations
  const [isDeleteUserModalOpen, setIsDeleteUserModalOpen] = useState(false);
  const [userToDeleteUid, setUserToDeleteUid] = useState<string | null>(null);
  const [userToDeleteEmail, setUserToDeleteEmail] = useState("");


  // States for Editing User Profile
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  useBackToClose(!!editingUser, () => setEditingUser(null));
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("trainer");
  const [editTeam, setEditTeam] = useState("");
  const [editVerein, setEditVerein] = useState("");
  const [editClub, setEditClub] = useState("");
  const [editLicense, setEditLicense] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSpecialization, setEditSpecialization] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editProfileError, setEditProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (editingUser) {
      setEditProfileError(null);
      setEditDisplayName(editingUser.displayName || "");
      setEditEmail(editingUser.email || "");
      setEditRole(editingUser.role || "trainer");
      setEditTeam(editingUser.team || "");
      setEditVerein(editingUser.verein || "");
      setEditClub(editingUser.clubId || "");
      setEditLicense(editingUser.license || "");
      setEditPhone(editingUser.phone || "");
      setEditSpecialization(editingUser.specialization || "");
      setEditNotes(editingUser.notes || "");
    } else {
      setEditProfileError(null);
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
        team: trimmedTeam,
        verein: editClub ? clubName(editClub) : editVerein.trim(),
        ...(editClub ? { clubId: editClub } : {}),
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
      setEditProfileError("Fehler beim Speichern des Profils: " + (err.message || "Unbekannter Fehler"));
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
    const unsubTeams = subscribeToAllTeams(setTeams);
    const unsubClubs = subscribeToClubs(setClubs);
    return () => {
      unsubUsers();
      unsubInvites();
      unsubTeams();
      unsubClubs();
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
        const club = await resolveInviteClub();
        const newUid = await createUserWithAuthAndProfile(
          inviteEmail.trim(),
          invitePassword,
          inviteRole,
          inviteName.trim(),
          inviteTeam.trim() || undefined,
          club?.name || inviteVerein.trim() || undefined,
          club?.id
        );
        if (invitePlan) await savePlan(newUid, {
          plan: invitePlan,
          exercisePackage: invitePlan === "planung" ? "basis" : null,
          ...(invitePlan === "komplett" ? soloSetup({ uid: newUid, role: inviteRole, clubId: club?.id }, users) : null),
        });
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
        const club = await resolveInviteClub();
        await createInvitation({
          email: inviteEmail.trim(),
          role: inviteRole,
          invitedBy: currentUser.uid,
          ...(club ? { clubId: club.id } : {})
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

  const [kaderError, setKaderError] = useState<{ uid: string; text: string } | null>(null);
  const handleUpdateKaderTeams = async (targetUser: UserProfile, teamIds: string[]) => {
    setKaderError(null);
    try {
      await setTrainerKaderTeams(teams, targetUser.uid, teamIds);
    } catch (err) {
      console.error("Kader-Freigabe fehlgeschlagen:", err);
      setKaderError({ uid: targetUser.uid, text: "Speichern fehlgeschlagen. Bitte noch einmal versuchen." });
    }
  };

  const toggleSeeAll = async (targetUser: UserProfile, type: 'exercises' | 'sessions' | 'periodizations') => {
    let defaultSeeAll = false;
    if (type === 'periodizations') {
      defaultSeeAll = targetUser.role === 'superuser';
    } else if (type === 'exercises') {
      defaultSeeAll = targetUser.role === 'admin' || targetUser.role === 'vereinsadmin' || targetUser.role === 'cheftrainer' || targetUser.role === 'standard_abo' || targetUser.role === 'superuser';
    } else {
      defaultSeeAll = targetUser.role === 'admin' || targetUser.role === 'vereinsadmin' || targetUser.role === 'cheftrainer' || targetUser.role === 'superuser';
    }

    const currentVal = type === 'exercises' 
      ? (targetUser.canSeeAllExercises !== undefined ? targetUser.canSeeAllExercises : defaultSeeAll)
      : type === 'sessions'
      ? (targetUser.canSeeAllSessions !== undefined ? targetUser.canSeeAllSessions : defaultSeeAll)
      : (targetUser.canSeeAllPeriodizations !== undefined ? targetUser.canSeeAllPeriodizations : defaultSeeAll);
    
    const update = type === 'exercises' 
      ? { canSeeAllExercises: !currentVal }
      : type === 'sessions'
      ? { canSeeAllSessions: !currentVal }
      : { canSeeAllPeriodizations: !currentVal };
    
    await saveUserProfile({
      ...targetUser,
      ...update
    });
  };

  const handleDeleteUser = (uid: string, email: string) => {
    if (uid === currentUser?.uid) {
      setStatusMessage({ type: "error", text: "Du kannst dich nicht selbst löschen." });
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

  const handleDeleteInvitation = async (id: string) => {
    try {
      await deleteInvitation(id);
    } catch (err) {
      console.error("Error deleting invitation:", err);
      setStatusMessage({ type: "error", text: "Die Einladung konnte nicht gelöscht werden." });
    }
  };

  if (!isSuperuser) {
    return (
      <div className="p-8 text-center text-slate-600 font-semibold">
        Zugriff verweigert. Diese Seite ist nur für den Super User zugänglich.
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <PageHeader
        icon={<Users />}
        title="Nutzerverwaltung"
        description={`${users.length} Nutzer: ${users.filter((u) => !u.plan).length} ohne Abo, ${users.filter((u) => u.plan === "planung").length} Planung, ${users.filter((u) => u.plan === "komplett").length} Komplett`}
        actions={view === "users" && <Button className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate}><UserPlus className="h-4 w-4" /> Nutzer anlegen</Button>}
      >
        <div className="mt-4 flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${view === v ? "bg-white text-slate-900 shadow" : "text-slate-600 hover:text-slate-900"}`}>{VIEWS[v]}</button>
          ))}
        </div>
      </PageHeader>

      {view === "users" && showCreate && (
          <Card className="max-w-xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-slate-900 font-bold">
                <UserPlus className="w-5 h-5 text-emerald-700" />
                Nutzer anlegen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Toggle Mode */}
              <div className="flex bg-slate-100 p-1 rounded-lg">
                <button 
                  type="button"
                  className={`flex-1 text-xs py-1.5 rounded-lg font-bold transition-all ${createDirectly ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
                  onClick={() => { setCreateDirectly(true); setStatusMessage(null); }}
                >
                  Direkt erstellen
                </button>
                <button 
                  type="button"
                  className={`flex-1 text-xs py-1.5 rounded-lg font-bold transition-all ${!createDirectly ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
                  onClick={() => { setCreateDirectly(false); setStatusMessage(null); }}
                >
                  Nur einladen
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600">E-Mail Adresse</label>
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
                    <label className="text-xs font-bold text-slate-600">Name / Anzeigename</label>
                    <Input 
                      type="text"
                      placeholder="z.B. Max Mustermann" 
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">Mannschaft / Team</label>
                      <Input 
                        type="text"
                        placeholder="z.B. U19, 1. Herren" 
                        value={inviteTeam}
                        onChange={(e) => setInviteTeam(e.target.value)}
                        list="teams-datalist"
                      />
                    </div>
                    {!clubsAssigned && <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600">Verein</label>
                      <Input 
                        type="text"
                        placeholder="z.B. FC Musterverein" 
                        value={inviteVerein}
                        onChange={(e) => setInviteVerein(e.target.value)}
                      />
                    </div>}
                  </div>
                  <datalist id="teams-datalist">
                    {teams.filter(t => !inviteClub || t.clubId === inviteClub).map(t => (
                      <option key={t.id} value={t.name} />
                    ))}
                  </datalist>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600">Passwort</label>
                    <Input 
                      type="text"
                      placeholder="Min. 6 Zeichen" 
                      value={invitePassword}
                      onChange={(e) => setInvitePassword(e.target.value)}
                    />
                  </div>
                </>
              )}

              {clubsAssigned && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600">Verein</label>
                  <ClubSelect label="Verein" clubs={clubs} value={inviteClub} onChange={setInviteClubChoice} name={inviteNewClub} onName={setInviteNewClub} />
                </div>
              )}

              {createDirectly && (
                <div className="space-y-2">
                  <label htmlFor="invite-plan" className="text-xs font-bold text-slate-600">Abo</label>
                  <select id="invite-plan" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900" value={invitePlan} onChange={(e) => setInvitePlan(e.target.value as typeof invitePlan)}>
                    <option value="">Verein (kein Abo)</option>
                    <option value="planung">Planung (Basis-Übungen)</option>
                    <option value="komplett">Komplett</option>
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600">Rolle</label>
                <Select value={inviteRole} onValueChange={(v: UserRole) => setInviteRole(v)} items={ROLE_LABELS}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isSuperuser && <SelectItem value="admin">Admin (Vollzugriff)</SelectItem>}
                    <SelectItem value="vereinsadmin">Vereinsadmin (Vollzugriff)</SelectItem>
                    <SelectItem value="cheftrainer">Cheftrainer (Vollzugriff)</SelectItem>
                    <SelectItem value="trainer">Trainer (Eingeschränkt)</SelectItem>
                    <SelectItem value="standard_abo">Standard-Abo (Nur Übungen & Grafik)</SelectItem>
                    <SelectItem value="neuanmeldung">Neuanmeldung (Ausstehend)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {statusMessage && (
                <div className={`p-3 rounded-lg text-xs font-medium border ${
                  statusMessage.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}>
                  {statusMessage.text}
                </div>
              )}

              <Button 
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition-all" 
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

      {view === "users" && <PlansCard users={users} clubName={clubName} onEdit={setEditingUser} onMove={setMovingUser} />}

      {view === "users" && <OldAccountCard users={users} />}

      {view === "exercises" && <ExerciseReleaseCard users={users} />}

      {/* Role Default Permissions & Bulk Assignment */}
      {view === "rights" && <RolePermissionsManager users={users.filter((u) => inSameClub(u, profile))} teams={teams.filter((t) => inSameClub(profile, t))} />}

      {view === "rights" && (
        <Card>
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
                  <TableHead className="w-[140px]">Zuletzt angemeldet</TableHead>
                  <TableHead>Freigaben</TableHead>
                  <TableHead className="text-right w-[80px]">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.uid}>
                    <TableCell className="align-top py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-slate-900">{u.displayName || "Unbekannt"}</span>
                        <span className="text-xs text-slate-600 truncate max-w-[170px]">{u.email}</span>
                        {clubsAssigned && !u.clubId && u.role !== 'neuanmeldung' && (
                          <span className="text-2xs text-amber-800 bg-amber-50 max-w-fit px-1.5 py-0.5 mt-1 rounded-lg font-bold border border-amber-200">
                            Verein fehlt: über den Stift eintragen
                          </span>
                        )}
                        {(u.clubId || u.verein) && (
                          <span className="text-2xs text-emerald-700 bg-emerald-50 max-w-fit px-1.5 py-0.5 mt-1 rounded-lg font-bold border border-emerald-100/80">
                            {/* Vor der Zuordnung und bei Neuanmeldungen steht hier nur, was der Trainer selbst eingetippt hat */}
                            Verein: {u.clubId ? clubName(u.clubId) : u.verein}
                          </span>
                        )}
                        {u.team && (
                          <span className="text-2xs text-blue-700 bg-blue-50 max-w-fit px-1.5 py-0.5 mt-1 rounded-lg font-bold border border-blue-200">
                            Mannschaft: {u.team}
                          </span>
                        )}
                        {u.license && (
                          <span className="text-2xs text-emerald-800 bg-emerald-50/50 max-w-fit px-1.5 py-0.5 mt-1 rounded-lg font-bold border border-emerald-100">
                            {u.license}
                          </span>
                        )}
                        {u.phone && (
                          <span className="text-2xs text-slate-600 mt-1">
                            {u.phone}
                          </span>
                        )}
                        {u.specialization && (
                          <span className="text-2xs text-slate-600 italic mt-0.5">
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
                          items={ROLE_LABELS}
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
                            <SelectItem value="standard_abo">Standard-Abo</SelectItem>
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
                          <span className="text-2xs text-slate-500 tabular-nums">
                            {new Date(u.lastLogin).toLocaleTimeString('de-DE', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })} Uhr
                          </span>
                        </div>
                      ) : u.createdAt ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-slate-600 font-medium text-xs">
                            {new Date(u.createdAt).toLocaleDateString('de-DE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric'
                            })}
                          </span>
                          <span className="text-2xs text-slate-500 tabular-nums">
                            {new Date(u.createdAt).toLocaleTimeString('de-DE', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })} Uhr
                          </span>
                          <span className="text-2xs text-amber-600 bg-amber-50 px-1 py-0.5 rounded-lg max-w-fit font-bold border border-amber-100">
                            Registriert
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic text-xs">Nie</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top py-4 whitespace-normal">
                      <div className="grid min-w-[190px] gap-4 sm:min-w-[380px] sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">Übungen</p>
                      {u.role === 'superuser' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Superuser-Vollzugriff
                        </Badge>
                      ) : (
                        <div className="space-y-2 max-w-[190px]">
                          {(() => {
                            const defaultSeeAll = u.role === 'admin' || u.role === 'vereinsadmin' || u.role === 'cheftrainer' || u.role === 'standard_abo';
                            const canSeeAll = u.canSeeAllExercises !== undefined ? u.canSeeAllExercises : defaultSeeAll;
                            return (
                              <>
                                <div>
                                  <Badge 
                                    variant={canSeeAll ? "default" : "outline"}
                                    className={`cursor-pointer text-2xs px-2 py-0.5 ${canSeeAll ? 'bg-blue-600 hover:bg-blue-700 font-bold border-transparent text-white' : 'text-slate-600 hover:text-slate-900 border-slate-200'}`}
                                    onClick={() => toggleSeeAll(u, 'exercises')}
                                  >
                                    {canSeeAll ? "Alle Übungen" : "Gewählte Ersteller"}
                                  </Badge>
                                </div>
                                {!canSeeAll && (
                                  <MultiSelectDropdown
                            inline
                                    label="Übungen von Erstellern sehen"
                                    placeholder="Ersteller wählen..."
                                    options={users.filter(other => other.uid !== u.uid && inSameClub(u, other)).map(other => ({
                                      value: other.uid,
                                      label: other.displayName || other.email.split('@')[0]
                                    }))}
                                    selected={u.visibleExerciseCreators || u.visibleTrainers || []}
                                    onChange={(nextVal) => handleUpdateExerciseCreators(u, nextVal)}
                                  />
                                )}
                                <p className="text-2xs text-slate-500 italic">Eigene Übungen immer sichtbar & bearbeitbar</p>
                              </>
                            );
                          })()}
                        </div>
                      )}
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">Einheiten</p>
                      {u.role === 'superuser' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Superuser-Vollzugriff
                        </Badge>
                      ) : u.role === 'standard_abo' ? (
                        <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-2xs font-medium">
                          Kein Zugriff (Standard-Abo)
                        </Badge>
                      ) : (
                        <div className="space-y-2 max-w-[190px]">
                          {(() => {
                            const defaultSeeAll = u.role === 'admin' || u.role === 'vereinsadmin' || u.role === 'cheftrainer';
                            const canSeeAll = u.canSeeAllSessions !== undefined ? u.canSeeAllSessions : defaultSeeAll;
                            return (
                              <>
                                <div>
                                  <Badge 
                                    variant={canSeeAll ? "default" : "outline"}
                                    className={`cursor-pointer text-2xs px-2 py-0.5 ${canSeeAll ? 'bg-purple-600 hover:bg-purple-700 font-bold border-transparent text-white' : 'text-slate-600 hover:text-slate-900 border-slate-200'}`}
                                    onClick={() => toggleSeeAll(u, 'sessions')}
                                  >
                                    {canSeeAll ? "Alle Einheiten" : "Gewählte Mannschaften"}
                                  </Badge>
                                </div>
                                {!canSeeAll && (
                                  <MultiSelectDropdown
                            inline
                                    label="Mannschaften (Teams) sehen"
                                    placeholder="Mannschaft wählen..."
                                    options={teams.filter(t => inSameClub(u, t)).map(t => ({
                                      value: t.name,
                                      label: t.name
                                    }))}
                                    selected={u.visibleSessionTeams || []}
                                    onChange={(nextVal) => handleUpdateSessionTeams(u, nextVal)}
                                  />
                                )}
                                <p className="text-2xs text-slate-500 italic">Eigene Einheiten immer sichtbar & bearbeitbar</p>
                              </>
                            );
                          })()}
                        </div>
                      )}
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">Periodisierungspläne</p>
                      {u.role === 'superuser' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          Superuser-Vollzugriff
                        </Badge>
                      ) : u.role === 'standard_abo' ? (
                        <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-2xs font-medium">
                          Kein Zugriff (Standard-Abo)
                        </Badge>
                      ) : (
                        <div className="space-y-2 max-w-[190px]">
                          {(() => {
                            const defaultSeeAll = u.role === 'superuser';
                            const canSeeAll = u.canSeeAllPeriodizations !== undefined ? u.canSeeAllPeriodizations : defaultSeeAll;
                            return (
                              <>
                                <div>
                                  <Badge 
                                    variant={canSeeAll ? "default" : "outline"}
                                    className={`cursor-pointer text-2xs px-2 py-0.5 ${canSeeAll ? 'bg-emerald-700 hover:bg-emerald-800 font-bold border-transparent text-white' : 'text-slate-600 hover:text-slate-900 border-slate-200'}`}
                                    onClick={() => toggleSeeAll(u, 'periodizations')}
                                  >
                                    {canSeeAll ? "Alle Pläne" : "Gewählte Mannschaften"}
                                  </Badge>
                                </div>
                                {!canSeeAll && (
                                  <MultiSelectDropdown
                            inline
                                    label="Mannschaften (Teams) sehen"
                                    placeholder="Mannschaft wählen..."
                                    options={teams.filter(t => inSameClub(u, t)).map(t => ({
                                      value: t.name,
                                      label: t.name
                                    }))}
                                    selected={u.visiblePeriodizationTeams || []}
                                    onChange={(nextVal) => handleUpdatePeriodizationTeams(u, nextVal)}
                                  />
                                )}
                                <p className="text-2xs text-slate-500 italic">Eigene Pläne immer sichtbar & bearbeitbar</p>
                              </>
                            );
                          })()}
                        </div>
                      )}
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">Kader</p>
                      {u.role === 'superuser' || u.role === 'admin' || u.role === 'vereinsadmin' ? (
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 font-medium">
                          {u.role === 'superuser' ? 'Superuser-Vollzugriff' : 'Alle Kader (Admin)'}
                        </Badge>
                      ) : u.role === 'standard_abo' ? (
                        <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-2xs font-medium">
                          Kein Zugriff (Standard-Abo)
                        </Badge>
                      ) : (
                        <div className="space-y-2 max-w-[190px]">
                          <MultiSelectDropdown
                            inline
                            label="Kader dieser Mannschaften"
                            placeholder="Kein Kader"
                            options={teams.filter(t => inSameClub(u, t)).map(t => ({ value: t.id, label: t.name }))}
                            selected={teams.filter(t => t.trainerUids?.includes(u.uid)).map(t => t.id)}
                            onChange={(teamIds) => handleUpdateKaderTeams(u, teamIds)}
                          />
                          <p className="text-2xs text-slate-500 italic">Spielerliste, Anwesenheit & Spielzeiten sehen und bearbeiten</p>
                          {kaderError?.uid === u.uid && <p role="alert" className="text-2xs font-semibold text-rose-600">{kaderError.text}</p>}
                        </div>
                      )}
                      </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top py-4">
                      <div className="flex items-center justify-end gap-1">
                        {isSuperuser && u.role !== 'superuser' && (
                          <Button aria-label="Nutzer bearbeiten" 
                            variant="ghost" 
                            size="icon" 
                            className="text-slate-600 hover:text-emerald-700 hover:bg-slate-50"
                            onClick={() => setEditingUser(u)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        )}
                        {isSuperuser && u.role !== 'superuser' && u.uid !== currentUser?.uid && (
                          <Button aria-label="Nutzer löschen" 
                            variant="ghost" 
                            size="icon" 
                            className="text-rose-500 hover:text-rose-600 hover:bg-rose-50"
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
      )}

      {view === "rights" && <ClubsCard users={users} clubs={clubs} />}

      {/* Vereins-Branding & Hintergrundbild für Landingpage */}
      {view === "rights" && (
        <ClubBrandingManager users={users} teams={teams} />
      )}

      {view === "rights" && <TeamNameCheckCard users={users} teams={teams} />}

      {view === "rights" && <PictureCleanupCard />}

      {view === "users" && (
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
                        <span className="flex items-center gap-1 text-emerald-700 text-sm"><CheckCircle className="w-3 h-3" /> Akzeptiert</span>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-600 text-sm">
                      {new Date(inv.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <HoldToDeleteButton aria-label="Einladung löschen" 
                        variant="ghost" 
                        size="icon" 
                        className="text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                        onHoldComplete={() => handleDeleteInvitation(inv.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </HoldToDeleteButton>
                    </TableCell>
                  </TableRow>
                ))}
                {invitations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-slate-600">Keine offenen Einladungen</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Edit Profile Modal/Dialog */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200/80 shadow-xl bg-white max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-white border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-slate-900 font-bold text-base tracking-tight">
                    Trainer-Profil bearbeiten
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Ändere Name, E-Mail-Adresse, Kontaktdaten oder die Lizenz dieses Trainers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Schließen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedProfile} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-medium text-slate-600">Name / Trainername</label>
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
                    <label className="text-xs font-medium text-slate-600">E-Mail-Adresse</label>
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
                    <label className="text-xs font-medium text-slate-600">System-Rolle</label>
                    <Select value={editRole} onValueChange={(v: UserRole) => setEditRole(v)} items={ROLE_LABELS}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="superuser">Superuser (Vollzugriff + Systemadmin)</SelectItem>
                        <SelectItem value="admin">Admin (Vollzugriff)</SelectItem>
                        <SelectItem value="vereinsadmin">Vereinsadmin (Vollzugriff)</SelectItem>
                        <SelectItem value="cheftrainer">Cheftrainer (Vollzugriff auf Übungen & Einheiten)</SelectItem>
                        <SelectItem value="trainer">Trainer (Eingeschränkte Sichtbarkeit)</SelectItem>
                        <SelectItem value="standard_abo">Standard-Abo (Nur Übungssammlung & Grafik)</SelectItem>
                        <SelectItem value="neuanmeldung">Neuanmeldung (Ausstehende Freischaltung)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600">Haupt-Mannschaft / Team</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. U19, U17, 1. Herren"
                      value={editTeam}
                      onChange={(e) => setEditTeam(e.target.value)}
                      list="edit-teams-datalist"
                    />
                    <datalist id="edit-teams-datalist">
                      {teams.filter(t => !editClub || t.clubId === editClub).map(t => (
                        <option key={t.id} value={t.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600">Verein</label>
                    {editingUser.clubId ? (
                      <div className="flex min-h-9 flex-wrap items-center gap-2 text-sm text-slate-900">
                        {clubName(editingUser.clubId)}
                        <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => { setMovingUser(editingUser); setEditingUser(null); }}>Verein wechseln</Button>
                      </div>
                    ) : clubsAssigned ? (
                        <Select value={editClub} onValueChange={(v: string) => setEditClub(v)} items={clubLabels}>
                          <SelectTrigger className="h-9 w-full text-xs"><SelectValue placeholder="Verein wählen" /></SelectTrigger>
                          <SelectContent>
                            {clubs.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                    ) : (
                      <Input
                        type="text"
                        className="text-xs"
                        placeholder="z.B. FC Musterverein"
                        value={editVerein}
                        onChange={(e) => setEditVerein(e.target.value)}
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600">Trainer-Lizenz</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. UEFA-A, B-Lizenz"
                      value={editLicense}
                      onChange={(e) => setEditLicense(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600">Mobil / WhatsApp</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. +49 170 123456"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-medium text-slate-600">Spezialisierung / Fokus</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. Taktik, Fitness, Torwart, Jugend"
                      value={editSpecialization}
                      onChange={(e) => setEditSpecialization(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-medium text-slate-600">Spezielle Notizen / Qualifikationen</label>
                    <Input
                      type="text"
                      className="text-xs"
                      placeholder="z.B. Verantwortlich für U19, Zusatzkurse..."
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              {editProfileError && (
                <div className="mx-6 mb-3 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {editProfileError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-3.5 bg-slate-50/70 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                  className="font-medium text-xs h-9 px-4 rounded-xl border-slate-200 text-slate-700 cursor-pointer"
                >
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs h-9 px-4 rounded-xl cursor-pointer"
                >
                  Speichern
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {movingUser && <ClubMoveDialog trainer={movingUser} clubs={clubs} onClose={() => setMovingUser(null)} />}

      {/* DELETE USER PROMPT */}
      <Dialog open={isDeleteUserModalOpen} onOpenChange={setIsDeleteUserModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center shrink-0 mt-0.5">
                <Trash2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                  Nutzer wirklich löschen?
                </DialogTitle>
                <p className="text-xs text-slate-600 mt-0.5 text-left">
                  Sofortiger Entzug des Zugriffs
                </p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 text-left">
            <p className="text-xs text-slate-600 leading-relaxed">
              Möchtest du den Nutzer <strong className="text-slate-900">{userToDeleteEmail}</strong> wirklich löschen? Er verliert sofort den Zugriff auf die App.
            </p>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2 flex justify-end">
            <Button
              onClick={() => setIsDeleteUserModalOpen(false)}
              variant="outline"
              className="border-slate-200 text-slate-700 hover:bg-slate-50 font-medium rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Abbrechen
            </Button>
            <HoldToDeleteButton
              onHoldComplete={confirmDeleteUser}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
            >
              Löschen
            </HoldToDeleteButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
