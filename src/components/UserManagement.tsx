import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToUsers, subscribeToInvitations, createInvitation, saveUserProfile, deleteUserProfile, deleteInvitation, createUserWithAuthAndProfile } from "@/lib/db";
import { UserProfile, Invitation, UserRole } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Users, Mail, Shield, CheckCircle, Clock, Trash2 } from "lucide-react";

export function UserManagement() {
  const { isSuperuser, user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("trainer");
  
  // States for direct creation
  const [createDirectly, setCreateDirectly] = useState(true);
  const [invitePassword, setInvitePassword] = useState("Start2026!");
  const [inviteName, setInviteName] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isSuperuser) return;
    const unsubUsers = subscribeToUsers(setUsers);
    const unsubInvites = subscribeToInvitations(setInvitations);
    return () => {
      unsubUsers();
      unsubInvites();
    };
  }, [isSuperuser]);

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
          inviteName.trim()
        );
        setStatusMessage({
          type: "success",
          text: `Nutzer ${inviteEmail} wurde erfolgreich angelegt! Passwort: ${invitePassword}`
        });
        // Reset fields
        setInviteEmail("");
        setInviteName("");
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
      }
      setStatusMessage({
        type: "error",
        text: errorMsg
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleVisibility = async (targetUser: UserProfile, trainerUid: string) => {
    const currentVisible = targetUser.visibleTrainers || [];
    const newVisible = currentVisible.includes(trainerUid)
      ? currentVisible.filter(id => id !== trainerUid)
      : [...currentVisible, trainerUid];
    
    await saveUserProfile({
      ...targetUser,
      visibleTrainers: newVisible
    });
  };

  const toggleSeeAll = async (targetUser: UserProfile, type: 'exercises' | 'sessions') => {
    const update = type === 'exercises' 
      ? { canSeeAllExercises: !targetUser.canSeeAllExercises }
      : { canSeeAllSessions: !targetUser.canSeeAllSessions };
    
    await saveUserProfile({
      ...targetUser,
      ...update
    });
  };

  const handleDeleteUser = async (uid: string, email: string) => {
    if (uid === currentUser?.uid) {
      alert("Du kannst dich nicht selbst löschen.");
      return;
    }
    if (confirm(`Möchtest du den Nutzer ${email} wirklich löschen? Er verliert sofort den Zugriff auf die App.`)) {
      await deleteUserProfile(uid);
    }
  };

  const handleDeleteInvitation = async (id: string, email: string) => {
    if (confirm(`Möchtest du die Einladung für ${email} wirklich löschen?`)) {
      await deleteInvitation(id);
    }
  };

  if (!isSuperuser) return null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                  <SelectItem value="admin">Admin (Vollzugriff)</SelectItem>
                  <SelectItem value="trainer">Trainer (Eingeschränkt)</SelectItem>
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

        <Card className="md:col-span-2">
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
                  <TableHead>Nutzer</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Sichtbarkeit (Trainer)</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.uid}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{u.displayName || "Unbekannt"}</span>
                        <span className="text-xs text-slate-500">{u.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {u.role === 'superuser' || u.uid === currentUser?.uid ? (
                        <Badge variant="default">
                          {u.role}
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
                          <SelectTrigger className="w-[110px] h-8 text-xs font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">admin</SelectItem>
                            <SelectItem value="trainer">trainer</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <span className="text-[10px] uppercase font-bold text-slate-400 mr-1">Global:</span>
                          <Badge 
                            variant={u.canSeeAllExercises ? "default" : "outline"}
                            className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.canSeeAllExercises ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                            onClick={() => toggleSeeAll(u, 'exercises')}
                          >
                            Alle Übungen
                          </Badge>
                          <Badge 
                            variant={u.canSeeAllSessions ? "default" : "outline"}
                            className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.canSeeAllSessions ? 'bg-purple-600 hover:bg-purple-700' : ''}`}
                            onClick={() => toggleSeeAll(u, 'sessions')}
                          >
                            Alle Einheiten
                          </Badge>
                        </div>
                        
                        {(!u.canSeeAllExercises || !u.canSeeAllSessions) && (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400 mr-1">Inhalte von:</span>
                            {users.filter(other => other.uid !== u.uid).map(otherUser => (
                              <Badge 
                                key={otherUser.uid}
                                variant={u.visibleTrainers?.includes(otherUser.uid) ? "default" : "outline"}
                                className={`cursor-pointer text-[10px] px-2 py-0.5 ${u.visibleTrainers?.includes(otherUser.uid) ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent' : ''}`}
                                onClick={() => toggleVisibility(u, otherUser.uid)}
                              >
                                {otherUser.displayName || otherUser.email.split('@')[0]}
                              </Badge>
                            ))}
                            {users.filter(other => other.uid !== u.uid).length === 0 && (
                              <span className="text-[10px] text-slate-400 italic">Keine anderen Nutzer</span>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {u.role !== 'superuser' && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => handleDeleteUser(u.uid, u.email)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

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
                      className="text-red-500 hover:text-red-600 hover:bg-red-50"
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
    </div>
  );
}
