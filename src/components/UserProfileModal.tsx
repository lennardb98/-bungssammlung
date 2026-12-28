import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { saveUserProfile, setShareExercises, subscribeToClubs, subscribeToTeams } from "@/lib/db";
import { Club, ShareLevel, Team, UserProfile } from "@/types";
import { SHARE_LABELS } from "../lib/clubs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Shield, Building2, Users2, Check, MessageSquareHeart, ExternalLink } from "lucide-react";

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function UserProfileModal({ isOpen, onClose }: UserProfileModalProps) {
  const { user, profile, isAdmin, isGuest } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [verein, setVerein] = useState(profile?.verein || "");
  const [team, setTeam] = useState(profile?.team || "");
  const [availableTeams, setAvailableTeams] = useState<Team[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [sharingState, setSharingState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || "");
      setVerein(profile.verein || "");
      setTeam(profile.team || "");
    }
  }, [profile, isOpen]);

  useEffect(() => {
    const unsub = subscribeToTeams(setAvailableTeams);
    return () => unsub();
  }, []);

  const clubId = profile?.clubId;
  useEffect(() => (isOpen && clubId ? subscribeToClubs(setClubs) : undefined), [isOpen, clubId]);

  const changeSharing = async (level: ShareLevel) => {
    setSharingState('saving');
    try {
      await setShareExercises(level);
      setSharingState('saved');
    } catch (err) {
      console.error("Fehler beim Speichern der Freigabe:", err);
      setSharingState('error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !user) return;

    setIsSaving(true);
    try {
      await saveUserProfile({
        uid: profile.uid,
        displayName: displayName.trim(),
        ...(clubId ? {} : { verein: verein.trim() }),
        // Die Mannschaft gibt Zugriff auf Einheiten und Pläne, deshalb legen nur Admins sie fest
        ...(isAdmin ? { team: team.trim() } : {}),
      } as UserProfile);
      setSuccessMessage("Profil erfolgreich aktualisiert!");
      setTimeout(() => {
        setSuccessMessage("");
        onClose();
      }, 1000);
    } catch (err) {
      console.error("Fehler beim Aktualisieren des Profils:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[460px] bg-white rounded-2xl p-0 sm:p-0 overflow-x-hidden shadow-xl border border-slate-200/80 gap-0">
        <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100">
          <DialogTitle className="text-base font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <User className="w-4.5 h-4.5 text-emerald-700" />
            Mein Profil
          </DialogTitle>
          <p className="text-xs text-slate-600">
            Verbinde dein Profil mit deinem Verein und deiner Mannschaft, damit deine Daten priorisiert werden.
          </p>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col">
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">E-Mail</Label>
                <Input
                  value={user?.email || ""}
                  disabled
                  className="bg-slate-50 text-slate-600 text-xs cursor-not-allowed rounded-xl border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Rolle</Label>
                <div className="flex items-center gap-2 px-3 h-9 bg-slate-50 border border-slate-200/80 rounded-xl text-slate-700 text-xs font-medium">
                  <Shield className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="capitalize truncate">
                    {profile?.role === 'standard_abo' 
                      ? 'Standard-Abo' 
                      : profile?.role === 'superuser'
                      ? 'Superuser'
                      : profile?.role === 'vereinsadmin'
                      ? 'Vereinsadmin'
                      : profile?.role === 'cheftrainer'
                      ? 'Cheftrainer'
                      : profile?.role || "Trainer"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Name / Anzeigename</Label>
              <Input
                placeholder="z.B. Alex Schmidt"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="text-sm rounded-xl border-slate-200 focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                Verein / Club
              </Label>
              <Input
                placeholder="z.B. FC Bayern, Borussia Dortmund"
                value={clubId ? clubs.find((c) => c.id === clubId)?.name || verein : verein}
                disabled={!!clubId}
                onChange={(e) => setVerein(e.target.value)}
                className="text-sm rounded-xl border-slate-200 focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Users2 className="w-3.5 h-3.5 text-slate-500" />
                Hauptmannschaft
              </Label>
              <div className="space-y-2">
                <Input
                  placeholder="z.B. U19, 1. Mannschaft, U17"
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  disabled={!isAdmin}
                  className="text-sm rounded-xl border-slate-200 focus:border-emerald-500"
                />
                {isAdmin && availableTeams.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="text-2xs text-slate-500 mr-1 self-center">Schnellwahl:</span>
                    {availableTeams.map((t) => (
                      <button
                        key={t.id || t.name}
                        type="button"
                        onClick={() => setTeam(t.name)}
                        className={`text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          team === t.name
                            ? "bg-slate-900 text-white border-slate-900 font-semibold"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-2xs text-slate-500">
                Einheiten und Periodisierungspläne dieser Mannschaft werden dir automatisch als erstes angezeigt.
                {!isAdmin && " Ändern kann sie nur ein Admin."}
              </p>
            </div>

            {clubId && !isGuest && (
              <fieldset className="rounded-xl border border-slate-200 p-3" disabled={sharingState === 'saving'}>
                <legend className="px-1 text-sm font-semibold text-slate-800">Meine Übungen teilen</legend>
                <div className="space-y-1">
                  {(Object.keys(SHARE_LABELS) as ShareLevel[]).map((level) => (
                    <label key={level} className="flex min-h-9 items-center gap-3 text-sm text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="share-exercises"
                        className="h-4 w-4 shrink-0 accent-emerald-600"
                        checked={(profile?.shareExercises || 'none') === level}
                        onChange={() => changeSharing(level)}
                      />
                      {SHARE_LABELS[level]}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Geteilte Übungen erscheinen mit deinem Namen. Ausnahmen stellst du direkt an der Übung ein. Wen ein Admin für deine Übungen freigegeben hat, der sieht sie immer.
                </p>
                <p role="status" className={`text-xs font-medium ${sharingState ? "mt-2" : ""} ${sharingState === 'error' ? "text-rose-700" : "text-emerald-800"}`}>
                  {{ '': '', saving: 'Wird gespeichert …', saved: 'Gespeichert.', error: 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.' }[sharingState]}
                </p>
              </fieldset>
            )}

            {successMessage && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-2 animate-in fade-in">
                <Check className="w-4 h-4 text-emerald-700" />
                {successMessage}
              </div>
            )}

            {/* Feedback Link */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageSquareHeart className="w-4 h-4 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">Feedback oder Wünsche?</p>
                  <p className="text-2xs text-slate-600 truncate">Hilf uns, CoachCanvas weiter zu verbessern.</p>
                </div>
              </div>
              <a
                href="https://forms.gle/vTEZJmD2ZYjgAAELA"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium text-xs transition-colors shrink-0 cursor-pointer"
              >
                <span>Feedback</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              </a>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 sm:mx-0 sm:mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs h-9 rounded-xl font-medium cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs h-9 px-4 rounded-xl font-semibold cursor-pointer"
            >
              {isSaving ? "Speichern..." : "Profil speichern"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
